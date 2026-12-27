-- Phase 9 (Technical Review Hardening & GeoAI Quality Analytics)
-- ปิดช่องโหว่สิทธิ์ Storage/RPC และเพิ่มระบบคัดกรองคุณภาพ Ground Truth + Baseline เฉพาะแปลง
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- =========================================================================
-- 1. กำหนด REVOKE/GRANT EXECUTE สำหรับ RPC ของระบบอนุมัติ (006_admin_approvals)
-- =========================================================================
revoke all on function public.get_admin_approval_queue() from public;
grant execute on function public.get_admin_approval_queue() to authenticated;

revoke all on function public.get_admin_approval_logs(text, uuid) from public;
grant execute on function public.get_admin_approval_logs(text, uuid) to authenticated;

revoke all on function public.process_approval(text, uuid, text, text) from public;
grant execute on function public.process_approval(text, uuid, text, text) to authenticated;

-- =========================================================================
-- 2. ยกระดับ Storage Buckets ให้เป็น Private และอ่านได้เฉพาะเจ้าของหรือ Admin
--    - case-photos: รูปโรคพืชของสมาชิก (ไม่ให้บุคคลภายนอกหรือผู้ใช้อื่นดูข้ามสิทธิ์)
--    - garden-photos: รูปแปลงเกษตรของสมาชิก (ใช้ signed URL ในฝั่งหน้าเว็บ)
-- =========================================================================
insert into storage.buckets (id, name, public)
values
  ('case-photos', 'case-photos', false),
  ('garden-photos', 'garden-photos', false)
on conflict (id) do update
  set public = false;

drop policy if exists "case_photos_public_read" on storage.objects;
drop policy if exists "case_photos_owner_or_admin_read" on storage.objects;
create policy "case_photos_owner_or_admin_read"
  on storage.objects for select
  using (
    bucket_id = 'case-photos'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

drop policy if exists "garden_photos_public_read" on storage.objects;
drop policy if exists "garden_photos_owner_or_admin_read" on storage.objects;
create policy "garden_photos_owner_or_admin_read"
  on storage.objects for select
  using (
    bucket_id = 'garden-photos'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

-- =========================================================================
-- 3. เพิ่มคอลัมน์บริบท Baseline และคุณภาพข้อมูลใน anomaly_events
-- =========================================================================
alter table public.anomaly_events
  add column if not exists baseline_ndvi numeric(5,4),
  add column if not exists baseline_ndmi numeric(5,4),
  add column if not exists baseline_source text,
  add column if not exists processing_version text default 's2-geoai-v3.2',
  add column if not exists multi_pass_confirmed boolean default false,
  add column if not exists sufficient_data boolean default true;

-- =========================================================================
-- 4. เพิ่มระบบคุณภาพ Ground Truth ใน field_observations
--    ไม่นับผลตรวจภาคสนามที่ยังไม่ผ่านการตรวจเป็น Ground Truth สมบูรณ์อัตโนมัติ
-- =========================================================================
alter table public.field_observations
  add column if not exists observation_category text not null default 'uncertain'
    check (observation_category in ('no_issue', 'wintering', 'yellow_leaf', 'localized_damage', 'uncertain')),
  add column if not exists sub_location_note text,
  add column if not exists photo_path text,
  add column if not exists review_status text not null default 'pending_review'
    check (review_status in ('pending_review', 'validated_ground_truth', 'rejected_noisy')),
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text;

create index if not exists idx_field_observations_review_status
  on public.field_observations (review_status, created_at desc);

-- ให้ Admin อัปเดตสถานะ review_status ของผลตรวจภาคสนามได้ผ่าน RLS หรือ RPC
drop policy if exists "own_field_observations" on public.field_observations;
create policy "own_field_observations"
  on public.field_observations for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- =========================================================================
-- 5. อัปเดต Trigger: เปลี่ยนสถานะ anomaly_events เฉพาะเมื่อผ่านคุณภาพหรือรับทราบ
-- =========================================================================
create or replace function public.sync_anomaly_status_from_observation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_valid_issue boolean;
  v_has_valid_normal boolean;
begin
  -- หากเพิ่งส่งผลตรวจ (pending_review) ให้ตั้งสถานะ anomaly เป็น acknowledged รอตรวจสอบ
  if new.review_status = 'pending_review' then
    update public.anomaly_events
    set status = case
      when status = 'open' then 'acknowledged'
      else status
    end
    where id = new.anomaly_id;
    return new;
  end if;

  -- เมื่อ Admin ตัดสิน review_status (validated_ground_truth หรือ rejected_noisy)
  select
    exists (
      select 1 from public.field_observations
      where anomaly_id = new.anomaly_id
        and review_status = 'validated_ground_truth'
        and verdict = 'confirmed_issue'
    ),
    exists (
      select 1 from public.field_observations
      where anomaly_id = new.anomaly_id
        and review_status = 'validated_ground_truth'
        and verdict = 'false_alarm_normal'
    )
  into v_has_valid_issue, v_has_valid_normal;

  update public.anomaly_events
  set status = case
    when v_has_valid_issue then 'verified_issue'
    when v_has_valid_normal then 'verified_normal'
    when new.review_status = 'rejected_noisy' then 'open'
    else 'acknowledged'
  end
  where id = new.anomaly_id;

  return new;
end;
$$;

drop trigger if exists trg_sync_anomaly_from_observation on public.field_observations;
create trigger trg_sync_anomaly_from_observation
  after insert or update of review_status, verdict on public.field_observations
  for each row execute function public.sync_anomaly_status_from_observation();

-- =========================================================================
-- 6. RPC สำหรับ Admin ตรวจสอบคุณภาพ Ground Truth ของ Field Observation
-- =========================================================================
create or replace function public.review_field_observation(
  p_obs_id uuid,
  p_review_status text,
  p_review_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: เฉพาะผู้ดูแลระบบเท่านั้น';
  end if;

  if p_review_status not in ('validated_ground_truth', 'rejected_noisy', 'pending_review') then
    raise exception 'INVALID_STATUS: สถานะตรวจสอบไม่ถูกต้อง';
  end if;

  update public.field_observations
  set
    review_status = p_review_status,
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_note = nullif(trim(coalesce(p_review_note, '')), '')
  where id = p_obs_id
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'NOT_FOUND: ไม่พบรายการผลตรวจภาคสนาม';
  end if;

  return jsonb_build_object(
    'ok', true,
    'observation_id', v_updated_id,
    'review_status', p_review_status
  );
end;
$$;

revoke all on function public.review_field_observation(uuid, text, text) from public;
grant execute on function public.review_field_observation(uuid, text, text) to authenticated;

-- =========================================================================
-- 7. อัปเกรด get_admin_satellite_overview(): แยก Platform Analytics vs GeoAI Quality
--    ไม่เปิดเผย PII ของผู้ใช้ (ไม่มี user_id, email หรือพิกัดระบุตัวตน)
-- =========================================================================
create or replace function public.get_admin_satellite_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_plots int := 0;
  v_polygon_plots int := 0;
  v_scenes_real int := 0;
  v_scenes_demo int := 0;
  v_scenes_30d int := 0;
  v_sufficient_scenes_30d int := 0;
  v_jobs_ok int := 0;
  v_jobs_fail int := 0;
  v_open_alerts int := 0;
  v_anomalies_30d int := 0;
  v_obs_confirmed int := 0;
  v_obs_false int := 0;
  v_obs_pending_review int := 0;
  v_obs_validated_total int := 0;
  v_obs_rejected_noisy int := 0;
  v_recent_jobs jsonb := '[]'::jsonb;
  v_recent_observations jsonb := '[]'::jsonb;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: เฉพาะผู้ดูแลระบบเท่านั้น';
  end if;

  select
    count(*),
    count(*) filter (where boundary_geom is not null)
  into v_total_plots, v_polygon_plots
  from public.farm_plots;

  select
    count(*) filter (where source_mode = 'cdse'),
    count(*) filter (where source_mode = 'demo_synthetic'),
    count(*) filter (where created_at >= now() - interval '30 days'),
    count(*) filter (
      where created_at >= now() - interval '30 days'
        and coalesce(valid_pixel_ratio, 0) >= 0.40
    )
  into v_scenes_real, v_scenes_demo, v_scenes_30d, v_sufficient_scenes_30d
  from public.satellite_scenes;

  select
    count(*) filter (where status = 'completed' and created_at >= now() - interval '30 days'),
    count(*) filter (where status = 'failed' and created_at >= now() - interval '30 days')
  into v_jobs_ok, v_jobs_fail
  from public.analysis_jobs;

  select
    count(*) filter (where status = 'open' and severity in ('watch', 'alert', 'critical')),
    count(*) filter (where created_at >= now() - interval '30 days' and severity in ('watch', 'alert', 'critical'))
  into v_open_alerts, v_anomalies_30d
  from public.anomaly_events;

  -- GeoAI Quality Analytics: นับเฉพาะผลที่ Admin ตรวจคุณภาพแล้วเป็น Ground Truth สำหรับคำนวณ Precision
  select
    count(*) filter (where review_status = 'validated_ground_truth' and verdict = 'confirmed_issue'),
    count(*) filter (where review_status = 'validated_ground_truth' and verdict = 'false_alarm_normal'),
    count(*) filter (where review_status = 'pending_review'),
    count(*) filter (where review_status = 'validated_ground_truth'),
    count(*) filter (where review_status = 'rejected_noisy')
  into
    v_obs_confirmed,
    v_obs_false,
    v_obs_pending_review,
    v_obs_validated_total,
    v_obs_rejected_noisy
  from public.field_observations;

  select coalesce(jsonb_agg(j order by j.created_at desc), '[]'::jsonb)
  into v_recent_jobs
  from (
    select
      id,
      job_type,
      status,
      source_mode,
      coalesce(left(error_message, 160), '') as error_message,
      created_at,
      finished_at
    from public.analysis_jobs
    order by created_at desc
    limit 12
  ) j;

  select coalesce(jsonb_agg(o order by o.created_at desc), '[]'::jsonb)
  into v_recent_observations
  from (
    select
      fo.id,
      coalesce(fp.plot_name, 'ไม่ระบุแปลง') as plot_name,
      ae.anomaly_type,
      ae.severity,
      fo.verdict,
      fo.observation_category,
      fo.review_status,
      coalesce(left(fo.observed_symptoms, 120), '') as observed_symptoms,
      coalesce(left(fo.sub_location_note, 80), '') as sub_location_note,
      fo.observed_at,
      fo.created_at,
      fo.review_note
    from public.field_observations fo
    left join public.farm_plots fp on fp.id = fo.plot_id
    left join public.anomaly_events ae on ae.id = fo.anomaly_id
    order by
      case when fo.review_status = 'pending_review' then 0 else 1 end asc,
      fo.created_at desc
    limit 15
  ) o;

  return jsonb_build_object(
    'total_plots', v_total_plots,
    'polygon_plots', v_polygon_plots,
    'scenes_real', v_scenes_real,
    'scenes_demo', v_scenes_demo,
    'total_scenes_30d', v_scenes_30d,
    'sufficient_scenes_30d', v_sufficient_scenes_30d,
    'jobs_completed_30d', v_jobs_ok,
    'jobs_failed_30d', v_jobs_fail,
    'open_alerts', v_open_alerts,
    'anomalies_30d', v_anomalies_30d,
    'observations_confirmed', v_obs_confirmed,
    'observations_false_alarm', v_obs_false,
    'observations_pending_review', v_obs_pending_review,
    'observations_validated_total', v_obs_validated_total,
    'observations_rejected_noisy', v_obs_rejected_noisy,
    'recent_jobs', v_recent_jobs,
    'recent_observations', v_recent_observations
  );
end;
$$;

revoke all on function public.get_admin_satellite_overview() from public;
grant execute on function public.get_admin_satellite_overview() to authenticated;

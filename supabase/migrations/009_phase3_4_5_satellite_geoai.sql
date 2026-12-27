-- Phase 3–5: โครงสร้างฐานข้อมูลดาวเทียม (Sentinel-2), ดัชนีพืช (NDVI/NDMI), งานประมวลผล, GeoAI Anomaly และผลยืนยันภาคสนาม
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- 1. ตาราง satellite_scenes เก็บ Metadata ภาพดาวเทียมและเส้นทางภาพตัวอย่าง
create table if not exists public.satellite_scenes (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.farm_plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  scene_id text not null,
  acquired_date date not null,
  cloud_cover_pct numeric(5, 2) check (cloud_cover_pct is null or (cloud_cover_pct >= 0 and cloud_cover_pct <= 100)),
  valid_pixel_ratio numeric(5, 4) check (valid_pixel_ratio is null or (valid_pixel_ratio >= 0 and valid_pixel_ratio <= 1)),
  source_mode text not null default 'cdse' check (source_mode in ('cdse', 'demo_synthetic')),
  preview_storage_path text,
  bbox jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (plot_id, acquired_date, source_mode)
);

create index if not exists idx_satellite_scenes_plot_date
  on public.satellite_scenes (plot_id, acquired_date desc);

alter table public.satellite_scenes enable row level security;

drop policy if exists "own_satellite_scenes_all" on public.satellite_scenes;
create policy "own_satellite_scenes_all"
  on public.satellite_scenes for all
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (select 1 from public.farm_plots p where p.id = plot_id and p.user_id = auth.uid())
    )
  );

-- 2. ตาราง vegetation_indices เก็บ Time-series NDVI & NDMI รายแปลง (ผ่าน Cloud Mask แล้ว)
create table if not exists public.vegetation_indices (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.farm_plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  scene_ref_id uuid references public.satellite_scenes(id) on delete set null,
  observed_date date not null,
  ndvi_mean numeric(6, 4),
  ndvi_min numeric(6, 4),
  ndvi_max numeric(6, 4),
  ndvi_std numeric(6, 4),
  ndmi_mean numeric(6, 4),
  ndmi_min numeric(6, 4),
  ndmi_max numeric(6, 4),
  ndmi_std numeric(6, 4),
  valid_pixel_ratio numeric(5, 4),
  cloud_cover_pct numeric(5, 2),
  rainfall_mm_7d numeric(7, 2),
  source_mode text not null default 'cdse' check (source_mode in ('cdse', 'demo_synthetic')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (plot_id, observed_date, source_mode)
);

create index if not exists idx_vegetation_indices_plot_date
  on public.vegetation_indices (plot_id, observed_date desc);

alter table public.vegetation_indices enable row level security;

drop policy if exists "own_vegetation_indices_all" on public.vegetation_indices;
create policy "own_vegetation_indices_all"
  on public.vegetation_indices for all
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (select 1 from public.farm_plots p where p.id = plot_id and p.user_id = auth.uid())
    )
  );

-- 3. ตาราง analysis_jobs ควบคุมสถานะและกันงานซ้ำ (Idempotency)
create table if not exists public.analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.farm_plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_type text not null check (job_type in ('satellite_sync', 'geoai_analyze')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  source_mode text not null default 'cdse' check (source_mode in ('cdse', 'demo_synthetic')),
  idempotency_key text,
  error_message text,
  meta jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_analysis_jobs_plot_created
  on public.analysis_jobs (plot_id, created_at desc);

create index if not exists idx_analysis_jobs_status
  on public.analysis_jobs (status, created_at desc);

alter table public.analysis_jobs enable row level security;

drop policy if exists "own_analysis_jobs_all" on public.analysis_jobs;
create policy "own_analysis_jobs_all"
  on public.analysis_jobs for all
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (select 1 from public.farm_plots p where p.id = plot_id and p.user_id = auth.uid())
    )
  );

-- 4. ตาราง anomaly_events เก็บผลตรวจความผิดปกติเชิงสถิติ + คำอธิบาย GeoAI
create table if not exists public.anomaly_events (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid not null references public.farm_plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  detected_date date not null,
  anomaly_type text not null check (
    anomaly_type in (
      'healthy',
      'seasonal_wintering',
      'water_stress',
      'canopy_decline',
      'patch_stress',
      'cloudy_uncertain'
    )
  ),
  severity text not null check (severity in ('normal', 'watch', 'alert', 'critical')),
  confidence numeric(4, 2) check (confidence >= 0 and confidence <= 1),
  z_score_ndvi numeric(6, 2),
  delta_ndvi numeric(6, 4),
  delta_ndmi numeric(6, 4),
  ndvi_mean numeric(6, 4),
  ndmi_mean numeric(6, 4),
  spatial_std_ndvi numeric(6, 4),
  seasonal_note text,
  rule_summary text not null,
  ai_explanation text,
  recommended_actions jsonb not null default '[]'::jsonb,
  source_mode text not null default 'cdse' check (source_mode in ('cdse', 'demo_synthetic')),
  is_demo boolean not null default false,
  status text not null default 'open' check (
    status in ('open', 'verified_issue', 'verified_normal', 'dismissed')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_anomaly_events_plot_date
  on public.anomaly_events (plot_id, detected_date desc, created_at desc);

alter table public.anomaly_events enable row level security;

drop policy if exists "own_anomaly_events_all" on public.anomaly_events;
create policy "own_anomaly_events_all"
  on public.anomaly_events for all
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (select 1 from public.farm_plots p where p.id = plot_id and p.user_id = auth.uid())
    )
  );

-- 5. ตาราง field_observations เก็บการตรวจแปลงจริงของเกษตรกร (Ground-Truth Loop)
create table if not exists public.field_observations (
  id uuid primary key default gen_random_uuid(),
  anomaly_id uuid not null references public.anomaly_events(id) on delete cascade,
  plot_id uuid not null references public.farm_plots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  verdict text not null check (verdict in ('confirmed_issue', 'false_alarm_normal', 'uncertain')),
  observed_symptoms text,
  notes text,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_field_observations_plot
  on public.field_observations (plot_id, observed_at desc);

alter table public.field_observations enable row level security;

drop policy if exists "own_field_observations_all" on public.field_observations;
create policy "own_field_observations_all"
  on public.field_observations for all
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (select 1 from public.farm_plots p where p.id = plot_id and p.user_id = auth.uid())
    )
  );

-- Trigger อัปเดตสถานะของ anomaly_events อัตโนมัติเมื่อเกษตรกรยืนยันผลภาคสนาม
create or replace function public.sync_anomaly_status_from_observation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.verdict = 'confirmed_issue' then
    update public.anomaly_events set status = 'verified_issue' where id = new.anomaly_id;
  elsif new.verdict = 'false_alarm_normal' then
    update public.anomaly_events set status = 'verified_normal' where id = new.anomaly_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_anomaly_observation on public.field_observations;
create trigger trg_sync_anomaly_observation
  after insert on public.field_observations
  for each row execute function public.sync_anomaly_status_from_observation();

-- 6. Storage Bucket แบบส่วนตัวสำหรับภาพพรีวิว Raster ดาวเทียม (satellite-previews)
insert into storage.buckets (id, name, public)
values ('satellite-previews', 'satellite-previews', false)
on conflict (id) do update set public = false;

drop policy if exists "satellite_previews_owner_read" on storage.objects;
create policy "satellite_previews_owner_read"
  on storage.objects for select
  using (
    bucket_id = 'satellite-previews'
    and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin())
  );

drop policy if exists "satellite_previews_owner_write" on storage.objects;
create policy "satellite_previews_owner_write"
  on storage.objects for insert
  with check (
    bucket_id = 'satellite-previews'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "satellite_previews_owner_update" on storage.objects;
create policy "satellite_previews_owner_update"
  on storage.objects for update
  using (
    bucket_id = 'satellite-previews'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "satellite_previews_owner_delete" on storage.objects;
create policy "satellite_previews_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'satellite-previews'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- 7. อัปเดต allowlist ของ log_telemetry_event รองรับโมดูล satellite และ geoai
create or replace function public.log_telemetry_event(
  p_event_name text,
  p_feature text,
  p_session_id text,
  p_status text default 'ok',
  p_meta jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_event text := left(coalesce(trim(p_event_name), ''), 48);
  clean_feature text := left(coalesce(trim(p_feature), ''), 48);
  clean_session text := left(coalesce(trim(p_session_id), ''), 64);
  clean_status text := case when p_status in ('ok', 'warn', 'error') then p_status else 'ok' end;
  sanitized_meta jsonb;
  today_bkk date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if clean_session = '' or char_length(clean_session) < 8 then
    return false;
  end if;

  if clean_event not in (
    'session_active',
    'view_feature',
    'create_record',
    'update_record',
    'delete_record',
    'ai_query',
    'satellite_sync',
    'geoai_analyze',
    'field_verify',
    'error_occurred'
  ) then
    return false;
  end if;

  if clean_feature not in (
    'home',
    'garden',
    'satellite',
    'geoai',
    'library',
    'chat',
    'weather',
    'calculator',
    'ledger',
    'planner',
    'settings',
    'admin',
    'auth',
    'docs',
    'plantdoctor'
  ) then
    return false;
  end if;

  if clean_event = 'session_active' and exists (
    select 1
    from public.telemetry_events e
    where e.session_id = clean_session
      and e.event_name = 'session_active'
      and (e.created_at at time zone 'Asia/Bangkok')::date = today_bkk
  ) then
    return false;
  end if;

  if (
    select count(*)
    from public.telemetry_events e
    where e.session_id = clean_session
      and e.created_at >= now() - interval '24 hours'
  ) >= 80 then
    return false;
  end if;

  sanitized_meta := coalesce(p_meta, '{}'::jsonb)
    - 'email' - 'phone' - 'full_name' - 'address' - 'password' - 'token' - 'access_token' - 'lat' - 'lon';

  if octet_length(sanitized_meta::text) > 1024 then
    sanitized_meta := jsonb_build_object('truncated', true);
  end if;

  insert into public.telemetry_events (
    user_id,
    session_id,
    event_name,
    feature,
    status,
    meta
  ) values (
    auth.uid(),
    clean_session,
    clean_event,
    clean_feature,
    clean_status,
    sanitized_meta
  );

  return true;
end;
$$;

-- 8. RPC สำหรับ Admin Satellite & GeoAI Monitor (คืนเฉพาะยอดรวมและสถานะ ไม่เปิดเผย PII)
create or replace function public.get_admin_satellite_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_plots int;
  v_polygon_plots int;
  v_scenes_real int;
  v_scenes_demo int;
  v_jobs_completed int;
  v_jobs_failed int;
  v_anomalies_alert int;
  v_obs_confirmed int;
  v_obs_false_alarm int;
  v_recent_jobs jsonb;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: ต้องเป็นบัญชีแอดมินเท่านั้น';
  end if;

  select
    count(*),
    count(*) filter (where boundary_geojson is not null)
  into v_total_plots, v_polygon_plots
  from public.farm_plots;

  select
    count(*) filter (where source_mode = 'cdse'),
    count(*) filter (where source_mode = 'demo_synthetic')
  into v_scenes_real, v_scenes_demo
  from public.satellite_scenes;

  select
    count(*) filter (where status = 'completed'),
    count(*) filter (where status = 'failed')
  into v_jobs_completed, v_jobs_failed
  from public.analysis_jobs
  where created_at >= now() - interval '30 days';

  select count(*)
  into v_anomalies_alert
  from public.anomaly_events
  where severity in ('alert', 'critical') and status = 'open';

  select
    count(*) filter (where verdict = 'confirmed_issue'),
    count(*) filter (where verdict = 'false_alarm_normal')
  into v_obs_confirmed, v_obs_false_alarm
  from public.field_observations;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', j.id,
        'job_type', j.job_type,
        'status', j.status,
        'source_mode', j.source_mode,
        'error_message', left(coalesce(j.error_message, ''), 120),
        'created_at', j.created_at,
        'finished_at', j.finished_at
      )
      order by j.created_at desc
    ),
    '[]'::jsonb
  )
  into v_recent_jobs
  from (
    select id, job_type, status, source_mode, error_message, created_at, finished_at
    from public.analysis_jobs
    order by created_at desc
    limit 12
  ) j;

  return jsonb_build_object(
    'total_plots', coalesce(v_total_plots, 0),
    'polygon_plots', coalesce(v_polygon_plots, 0),
    'scenes_real', coalesce(v_scenes_real, 0),
    'scenes_demo', coalesce(v_scenes_demo, 0),
    'jobs_completed_30d', coalesce(v_jobs_completed, 0),
    'jobs_failed_30d', coalesce(v_jobs_failed, 0),
    'open_alerts', coalesce(v_anomalies_alert, 0),
    'observations_confirmed', coalesce(v_obs_confirmed, 0),
    'observations_false_alarm', coalesce(v_obs_false_alarm, 0),
    'recent_jobs', v_recent_jobs
  );
end;
$$;

grant execute on function public.get_admin_satellite_overview() to authenticated;

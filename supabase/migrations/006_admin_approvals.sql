-- โมดูล admin: ระบบอนุมัติพร้อมหน้าดูรายละเอียด, ประวัติการตรวจ (approval_logs) และ RPC ตรวจสิทธิ์ฝั่งเซิร์ฟเวอร์

-- 1. เพิ่มคอลัมน์สถานะอนุมัติ, เหตุผลปฏิเสธ, ผู้ส่ง และข้อมูลก่อนแก้ไข (previous_snapshot)
alter table public.varieties
  add column if not exists approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column if not exists rejection_reason text,
  add column if not exists submitted_by uuid references public.profiles(id) on delete set null,
  add column if not exists previous_snapshot jsonb;

update public.varieties
set approval_status = 'approved'
where verified = true and approval_status = 'pending';

alter table public.diseases
  add column if not exists approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column if not exists rejection_reason text,
  add column if not exists submitted_by uuid references public.profiles(id) on delete set null,
  add column if not exists previous_snapshot jsonb;

update public.diseases
set approval_status = 'approved'
where verified = true and approval_status = 'pending';

alter table public.diagnosis_cases
  add column if not exists approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column if not exists rejection_reason text;

-- 2. ตารางบันทึกประวัติการตรวจของแอดมิน (audit log)
create table if not exists public.approval_logs (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('variety', 'disease', 'diagnosis_case')),
  item_id uuid not null,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('approved', 'rejected')),
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_approval_logs_item
  on public.approval_logs (item_type, item_id, created_at desc);

alter table public.approval_logs enable row level security;

drop policy if exists "admin_read_approval_logs" on public.approval_logs;
create policy "admin_read_approval_logs"
  on public.approval_logs for select
  using (public.is_admin());

drop policy if exists "admin_insert_approval_logs" on public.approval_logs;
create policy "admin_insert_approval_logs"
  on public.approval_logs for insert
  with check (public.is_admin());

-- 3. ฟังก์ชันดึงรายการคิวอนุมัติทั้งหมดสำหรับแอดมิน (ตรวจสิทธิ์ is_admin ฝั่งเซิร์ฟเวอร์ ไม่เปิดเผย token)
create or replace function public.get_admin_approval_queue()
returns table (
  item_type text,
  item_id uuid,
  title text,
  subtitle text,
  approval_status text,
  rejection_reason text,
  submitted_at timestamptz,
  submitter_id uuid,
  submitter_name text,
  submitter_email text,
  submitter_joined_at timestamptz,
  image_url text,
  payload jsonb,
  previous_snapshot jsonb
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: ต้องเป็นบัญชีแอดมินเท่านั้น';
  end if;

  -- สายพันธุ์พืช (varieties)
  return query
  select
    'variety'::text,
    v.id,
    v.name,
    coalesce(p.name, 'ไม่ระบุพืช'),
    v.approval_status,
    v.rejection_reason,
    coalesce(v.updated_at, now()),
    v.submitted_by,
    coalesce(pr.full_name, 'ระบบ / ผู้ดูแล'),
    u.email::text,
    pr.created_at,
    p.image_url,
    jsonb_build_object(
      'ชื่อสายพันธุ์', v.name,
      'ชนิดพืช', coalesce(p.name, '-'),
      'จำนวนต้นต่อไร่', coalesce(v.trees_per_rai::text, '-'),
      'ระยะปลูก', coalesce(v.spacing_m, '-'),
      'ราคากล้าพันธุ์', coalesce(v.price_per_tree::text, '-'),
      'แสงแดด', coalesce(v.sunlight, '-'),
      'การรดน้ำ', coalesce(v.water_note, '-'),
      'การใส่ปุ๋ย', coalesce(v.fertilizer_note, '-'),
      'ปีที่เริ่มเก็บเกี่ยว', coalesce(v.harvest_start_year::text, '-'),
      'คำอธิบาย', coalesce(v.description, '-')
    ),
    v.previous_snapshot
  from public.varieties v
  left join public.plants p on p.id = v.plant_id
  left join public.profiles pr on pr.id = v.submitted_by
  left join auth.users u on u.id = v.submitted_by;

  -- โรคพืช (diseases)
  return query
  select
    'disease'::text,
    d.id,
    d.name,
    coalesce(left(d.symptoms, 60), 'ข้อมูลโรคพืช'),
    d.approval_status,
    d.rejection_reason,
    now(),
    d.submitted_by,
    coalesce(pr.full_name, 'ระบบ / ผู้ดูแล'),
    u.email::text,
    pr.created_at,
    d.image_url,
    jsonb_build_object(
      'ชื่อโรคพืช', d.name,
      'อาการ', coalesce(d.symptoms, '-'),
      'สาเหตุ', coalesce(d.cause, '-'),
      'ระดับความรุนแรง', coalesce(d.severity_guide, '-'),
      'การป้องกัน', coalesce(d.prevention, '-')
    ),
    d.previous_snapshot
  from public.diseases d
  left join public.profiles pr on pr.id = d.submitted_by
  left join auth.users u on u.id = d.submitted_by;

  -- เคสวินิจฉัยโรคพืช (diagnosis_cases)
  return query
  select
    'diagnosis_case'::text,
    c.id,
    coalesce(c.ai_disease_name, 'เคสวินิจฉัยโรคพืช'),
    coalesce(p.name, 'ไม่ระบุพืช'),
    c.approval_status,
    c.rejection_reason,
    c.created_at,
    c.user_id,
    coalesce(pr.full_name, 'สมาชิก'),
    u.email::text,
    pr.created_at,
    c.image_url,
    jsonb_build_object(
      'ผลวิเคราะห์เบื้องต้น', coalesce(c.ai_disease_name, '-'),
      'ชนิดพืช', coalesce(p.name, '-'),
      'ระดับความรุนแรง', coalesce(c.severity, '-'),
      'ความมั่นใจ AI', coalesce(round((c.ai_confidence * 100)::numeric, 0)::text || '%', '-'),
      'สถานะเคส', coalesce(c.status, '-'),
      'แผนการดูแล', coalesce(c.treatment_plan::text, '-')
    ),
    null::jsonb
  from public.diagnosis_cases c
  left join public.plants p on p.id = c.plant_id
  left join public.profiles pr on pr.id = c.user_id
  left join auth.users u on u.id = c.user_id;
end;
$$;

-- 4. ฟังก์ชันดึงประวัติการตรวจ (approval_logs) ของรายการนั้น
create or replace function public.get_admin_approval_logs(
  p_item_type text,
  p_item_id uuid
)
returns table (
  id uuid,
  action text,
  reason text,
  admin_name text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: ต้องเป็นบัญชีแอดมินเท่านั้น';
  end if;

  return query
  select
    l.id,
    l.action,
    l.reason,
    coalesce(pr.full_name, 'แอดมิน'),
    l.created_at
  from public.approval_logs l
  left join public.profiles pr on pr.id = l.admin_id
  where l.item_type = p_item_type
    and l.item_id = p_item_id
  order by l.created_at desc;
end;
$$;

-- 5. ฟังก์ชันอนุมัติ / ปฏิเสธ ใน Transaction เดียว พร้อมบันทึก approval_logs และแจ้งเตือนผู้ส่ง
create or replace function public.process_approval(
  p_item_type text,
  p_item_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_submitter_id uuid;
  v_title text;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_notify_text text;
begin
  if v_admin_id is null or not public.is_admin() then
    raise exception 'FORBIDDEN: ไม่มีสิทธิ์ดำเนินการ (ต้องเป็นบัญชีแอดมินเท่านั้น)';
  end if;

  if p_action not in ('approved', 'rejected') then
    raise exception 'INVALID_ACTION: สถานะไม่ถูกต้อง';
  end if;

  if p_action = 'rejected' and v_reason is null then
    raise exception 'REASON_REQUIRED: กรุณาระบุเหตุผลเมื่อปฏิเสธรายการ';
  end if;

  if p_item_type = 'variety' then
    update public.varieties
    set
      verified = (p_action = 'approved'),
      approval_status = p_action,
      rejection_reason = case when p_action = 'rejected' then v_reason else null end,
      updated_at = now()
    where id = p_item_id
    returning submitted_by, name into v_submitter_id, v_title;

  elsif p_item_type = 'disease' then
    update public.diseases
    set
      verified = (p_action = 'approved'),
      approval_status = p_action,
      rejection_reason = case when p_action = 'rejected' then v_reason else null end
    where id = p_item_id
    returning submitted_by, name into v_submitter_id, v_title;

  elsif p_item_type = 'diagnosis_case' then
    update public.diagnosis_cases
    set
      approval_status = p_action,
      rejection_reason = case when p_action = 'rejected' then v_reason else null end
    where id = p_item_id
    returning user_id, coalesce(ai_disease_name, 'เคสวินิจฉัยโรคพืช') into v_submitter_id, v_title;

    if v_title is not null and p_action = 'approved' then
      insert into public.kb_approved (case_id, summary, approved_by, approved_at)
      values (p_item_id, v_title, v_admin_id, now())
      on conflict (case_id) do update
      set summary = excluded.summary,
          approved_by = excluded.approved_by,
          approved_at = now();
    end if;
  else
    raise exception 'INVALID_TYPE: ประเภทรายการไม่ถูกต้อง';
  end if;

  if v_title is null then
    raise exception 'NOT_FOUND: ไม่พบรายการที่ต้องการตรวจสอบ';
  end if;

  insert into public.approval_logs (item_type, item_id, admin_id, action, reason)
  values (p_item_type, p_item_id, v_admin_id, p_action, v_reason);

  if v_submitter_id is not null then
    v_notify_text := case
      when p_action = 'approved' then 'รายการ "' || v_title || '" ได้รับการอนุมัติแล้ว'
      else 'รายการ "' || v_title || '" ไม่ผ่านการอนุมัติ: ' || v_reason
    end;
    insert into public.mock_notifications (user_id, channel, message)
    values (v_submitter_id, 'app', v_notify_text);
  end if;

  return jsonb_build_object('ok', true, 'action', p_action);
end;
$$;

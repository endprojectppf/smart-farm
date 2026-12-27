-- Phase 1: ยกระดับความปลอดภัย RLS, ระบบ Telemetry ที่ไม่เก็บ PII และบันทึกโควตา AI ฝั่งเซิร์ฟเวอร์
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- 1. ปิดช่องโหว่เดิมของ usage_stats (จาก with check (true) เป็นเฉพาะสมาชิกที่ยืนยันตัวตนแล้ว)
drop policy if exists "insert_stats" on public.usage_stats;
drop policy if exists "auth_insert_stats" on public.usage_stats;
create policy "auth_insert_stats"
  on public.usage_stats for insert
  with check (
    auth.uid() is not null
    and (user_id is null or user_id = auth.uid())
  );

create index if not exists idx_usage_stats_created_event
  on public.usage_stats (created_at desc, event);

-- 2. ตาราง telemetry_events สำหรับเก็บเหตุการณ์การใช้งานจริง (ไม่เก็บข้อมูลส่วนบุคคล PII)
create table if not exists public.telemetry_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  session_id text not null,
  event_name text not null,
  feature text not null,
  status text not null default 'ok' check (status in ('ok', 'warn', 'error')),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_telemetry_created
  on public.telemetry_events (created_at desc);

create index if not exists idx_telemetry_feature_event
  on public.telemetry_events (feature, event_name, created_at desc);

create index if not exists idx_telemetry_session_dedup
  on public.telemetry_events (session_id, event_name, created_at desc);

alter table public.telemetry_events enable row level security;

drop policy if exists "admin_read_telemetry_events" on public.telemetry_events;
create policy "admin_read_telemetry_events"
  on public.telemetry_events for select
  using (public.is_admin());

-- 3. ตาราง ai_request_logs สำหรับคุม Rate Limit และติดตามสุขภาพ Edge Functions
create table if not exists public.ai_request_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  function_name text not null check (
    function_name in ('chat', 'diagnose', 'parse-ledger', 'satellite-sync', 'geoai-analyze')
  ),
  model_used text,
  status text not null check (status in ('ok', 'rate_limited', 'error')),
  latency_ms int check (latency_ms is null or latency_ms >= 0),
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_request_logs_rate
  on public.ai_request_logs (user_id, function_name, created_at desc);

create index if not exists idx_ai_request_logs_created
  on public.ai_request_logs (created_at desc, function_name, status);

alter table public.ai_request_logs enable row level security;

drop policy if exists "own_read_ai_request_logs" on public.ai_request_logs;
create policy "own_read_ai_request_logs"
  on public.ai_request_logs for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "own_insert_ai_request_logs" on public.ai_request_logs;
create policy "own_insert_ai_request_logs"
  on public.ai_request_logs for insert
  with check (auth.uid() = user_id);

-- 4. RPC สำหรับบันทึกเหตุการณ์ใช้งานอย่างปลอดภัย (ตรวจสอบ whitelist, ลบ PII และกันนับ refresh ซ้ำ)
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
    'error_occurred'
  ) then
    return false;
  end if;

  if clean_feature not in (
    'home',
    'garden',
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

  -- ไม่นับ session_active ซ้ำภายในวันเดียวกันของ session เดิม (กันหน้า refresh เฟ้อ)
  if clean_event = 'session_active' and exists (
    select 1
    from public.telemetry_events e
    where e.session_id = clean_session
      and e.event_name = 'session_active'
      and (e.created_at at time zone 'Asia/Bangkok')::date = today_bkk
  ) then
    return false;
  end if;

  -- จำกัดไม่เกิน 80 เหตุการณ์ต่อ session ต่อ 24 ชั่วโมง เพื่อกันสแปม
  if (
    select count(*)
    from public.telemetry_events e
    where e.session_id = clean_session
      and e.created_at >= now() - interval '24 hours'
  ) >= 80 then
    return false;
  end if;

  -- ลบฟิลด์ที่อาจเป็นข้อมูลส่วนบุคคลออกจาก meta เสมอ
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

grant execute on function public.log_telemetry_event(text, text, text, text, jsonb) to anon, authenticated;

-- 5. RPC สรุปสถิติสำหรับ Admin Workspace (ส่งกลับเฉพาะยอดรวม ไม่เปิดเผยอีเมล/ชื่อผู้ใช้)
create or replace function public.get_admin_analytics_summary(p_days int default 14)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_days int := greatest(1, least(coalesce(p_days, 14), 90));
  today_bkk date := (now() at time zone 'Asia/Bangkok')::date;
  v_dau int;
  v_wau int;
  v_mau int;
  v_events_period int;
  v_error_events int;
  v_registered_users int;
  v_total_gardens int;
  v_total_area_rai numeric;
  v_features jsonb;
  v_daily jsonb;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: ต้องเป็นบัญชีแอดมินเท่านั้น';
  end if;

  select count(distinct coalesce('u:' || user_id::text, 's:' || session_id))
  into v_dau
  from public.telemetry_events
  where (created_at at time zone 'Asia/Bangkok')::date = today_bkk;

  select count(distinct coalesce('u:' || user_id::text, 's:' || session_id))
  into v_wau
  from public.telemetry_events
  where created_at >= now() - interval '7 days';

  select count(distinct coalesce('u:' || user_id::text, 's:' || session_id))
  into v_mau
  from public.telemetry_events
  where created_at >= now() - interval '30 days';

  select
    count(*),
    count(*) filter (where status = 'error')
  into v_events_period, v_error_events
  from public.telemetry_events
  where created_at >= now() - make_interval(days => safe_days);

  select count(*) into v_registered_users from public.profiles;
  select count(*), coalesce(sum(area_rai), 0)
  into v_total_gardens, v_total_area_rai
  from public.gardens;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'feature', f.feature,
        'total_events', f.total_events,
        'unique_sessions', f.unique_sessions
      )
      order by f.total_events desc
    ),
    '[]'::jsonb
  )
  into v_features
  from (
    select
      feature,
      count(*)::int as total_events,
      count(distinct coalesce('u:' || user_id::text, 's:' || session_id))::int as unique_sessions
    from public.telemetry_events
    where created_at >= now() - make_interval(days => safe_days)
    group by feature
  ) f;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date', d.day::text,
        'active_sessions', coalesce(t.active_sessions, 0),
        'total_events', coalesce(t.total_events, 0),
        'errors', coalesce(t.errors, 0)
      )
      order by d.day asc
    ),
    '[]'::jsonb
  )
  into v_daily
  from (
    select generate_series(today_bkk - (safe_days - 1), today_bkk, interval '1 day')::date as day
  ) d
  left join (
    select
      (created_at at time zone 'Asia/Bangkok')::date as day,
      count(distinct coalesce('u:' || user_id::text, 's:' || session_id))::int as active_sessions,
      count(*)::int as total_events,
      count(*) filter (where status = 'error')::int as errors
    from public.telemetry_events
    where created_at >= now() - make_interval(days => safe_days)
    group by 1
  ) t on t.day = d.day;

  return jsonb_build_object(
    'window_days', safe_days,
    'dau', coalesce(v_dau, 0),
    'wau', coalesce(v_wau, 0),
    'mau', coalesce(v_mau, 0),
    'events_period', coalesce(v_events_period, 0),
    'error_events_period', coalesce(v_error_events, 0),
    'registered_users', coalesce(v_registered_users, 0),
    'total_gardens', coalesce(v_total_gardens, 0),
    'total_area_rai', coalesce(v_total_area_rai, 0),
    'feature_breakdown', v_features,
    'daily_series', v_daily
  );
end;
$$;

grant execute on function public.get_admin_analytics_summary(int) to authenticated;

-- 6. RPC ตรวจสอบสุขภาพระบบและสถิติ Edge Functions 24 ชั่วโมงล่าสุดสำหรับ Admin
create or replace function public.get_admin_system_health()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_postgis boolean;
  v_ai_total_24h int;
  v_ai_errors_24h int;
  v_ai_rate_limited_24h int;
  v_ai_avg_latency int;
  v_ai_breakdown jsonb;
  v_pending_approvals int;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: ต้องเป็นบัญชีแอดมินเท่านั้น';
  end if;

  select exists(select 1 from pg_extension where extname = 'postgis')
  into v_has_postgis;

  select
    count(*),
    count(*) filter (where status = 'error'),
    count(*) filter (where status = 'rate_limited'),
    coalesce(round(avg(latency_ms))::int, 0)
  into v_ai_total_24h, v_ai_errors_24h, v_ai_rate_limited_24h, v_ai_avg_latency
  from public.ai_request_logs
  where created_at >= now() - interval '24 hours';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'function_name', fn.function_name,
        'total', fn.total,
        'errors', fn.errors,
        'rate_limited', fn.rate_limited,
        'avg_latency_ms', fn.avg_latency_ms
      )
      order by fn.total desc
    ),
    '[]'::jsonb
  )
  into v_ai_breakdown
  from (
    select
      function_name,
      count(*)::int as total,
      count(*) filter (where status = 'error')::int as errors,
      count(*) filter (where status = 'rate_limited')::int as rate_limited,
      coalesce(round(avg(latency_ms))::int, 0) as avg_latency_ms
    from public.ai_request_logs
    where created_at >= now() - interval '24 hours'
    group by function_name
  ) fn;

  select
    (select count(*) from public.varieties where approval_status = 'pending')
    + (select count(*) from public.diseases where approval_status = 'pending')
    + (select count(*) from public.diagnosis_cases where approval_status = 'pending')
  into v_pending_approvals;

  return jsonb_build_object(
    'checked_at', now(),
    'has_postgis', v_has_postgis,
    'has_telemetry_table', true,
    'pending_approvals', coalesce(v_pending_approvals, 0),
    'ai_24h', jsonb_build_object(
      'total', coalesce(v_ai_total_24h, 0),
      'errors', coalesce(v_ai_errors_24h, 0),
      'rate_limited', coalesce(v_ai_rate_limited_24h, 0),
      'avg_latency_ms', coalesce(v_ai_avg_latency, 0),
      'by_function', v_ai_breakdown
    )
  );
end;
$$;

grant execute on function public.get_admin_system_health() to authenticated;

## Data Model (Supabase / Postgres)

### แผนภาพความสัมพันธ์
```mermaid
erDiagram
  profiles ||--o{ gardens : owns
  plants ||--o{ varieties : has
  varieties ||--o{ growth_stages : has
  varieties ||--o{ growth_metrics : has
  gardens ||--o{ garden_logs : has
  gardens ||--o{ reminders : has
  plants ||--o{ plant_diseases : affected_by
  diseases ||--o{ plant_diseases : affects
  diseases ||--o{ treatments : treated_by
  profiles ||--o{ diagnosis_cases : creates
  diagnosis_cases ||--o{ case_followups : has
  diagnosis_cases ||--o| kb_approved : becomes
  profiles ||--o{ ledger_entries : records
  profiles ||--o{ farm_plans : makes
  profiles ||--o{ chat_messages : sends
```

### SQL: `supabase/migrations/001_init.sql`
```sql
create extension if not exists pgcrypto;

-- ผู้ใช้
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, phone text, address text,
  role text not null default 'user' check (role in ('user','admin')),
  notify_channel text default 'app' check (notify_channel in ('app','line','sms')),
  font_scale numeric default 1, theme text default 'light',
  created_at timestamptz default now()
);

-- Library
create table plants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null check (category in ('พืชไร่','พืชสวน')),
  description text, image_url text,
  search tsvector generated always as (to_tsvector('simple', coalesce(name,'')||' '||coalesce(description,''))) stored,
  updated_at timestamptz default now()
);
create table varieties (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references plants on delete cascade,
  name text not null,
  trees_per_rai int, spacing_m text, price_per_tree numeric,
  sunlight text, water_note text, fertilizer_note text,
  harvest_start_year int, description text,
  verified boolean default false,
  updated_at timestamptz default now(),
  unique (plant_id, name)
);
create table growth_stages (
  id uuid primary key default gen_random_uuid(),
  variety_id uuid not null references varieties on delete cascade,
  stage_order int not null, stage_name text not null,
  age_from_month int, age_to_month int,
  water_l_per_tree_week numeric, fertilizer_formula text,
  fertilizer_g_per_tree numeric, note text
);
-- ข้อมูลสำหรับกราฟ เลือกเพิ่ม/ลดตัวแปรได้
create table growth_metrics (
  id uuid primary key default gen_random_uuid(),
  variety_id uuid not null references varieties on delete cascade,
  age_year int not null,
  height_cm numeric, canopy_cm numeric, yield_kg_per_tree numeric,
  water_l_per_week numeric, fertilizer_g_per_year numeric, cost_per_rai numeric,
  unique (variety_id, age_year)
);

-- สวนของผู้ใช้
create table gardens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  name text not null, variety_id uuid references varieties,
  area_rai numeric, tree_count int, planted_on date,
  lat numeric, lon numeric, created_at timestamptz default now()
);
create table garden_logs (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references gardens on delete cascade,
  log_type text not null check (log_type in ('water','fertilize','medicine','harvest','note')),
  amount numeric, unit text, note text, photo_url text,
  logged_at timestamptz default now()
);
create table reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  garden_id uuid references gardens on delete cascade,
  type text not null check (type in ('water','fertilize','medicine','weather','other')),
  title text not null, due_at timestamptz not null,
  repeat_days int, done boolean default false, source text default 'manual'
);

-- โรคพืช
create table diseases (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, symptoms text, cause text,
  severity_guide text, prevention text, image_url text,
  verified boolean default false,
  search tsvector generated always as (to_tsvector('simple', coalesce(name,'')||' '||coalesce(symptoms,''))) stored
);
create table plant_diseases (
  plant_id uuid references plants on delete cascade,
  disease_id uuid references diseases on delete cascade,
  primary key (plant_id, disease_id)
);
create table treatments (
  id uuid primary key default gen_random_uuid(),
  disease_id uuid not null references diseases on delete cascade,
  severity text check (severity in ('low','medium','high')),
  method text not null, chemical_name text, dosage text,
  safety_warning text, duration_days int, step_order int default 1
);

-- เคสวินิจฉัย
create table diagnosis_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  garden_id uuid references gardens,
  plant_id uuid references plants,
  image_url text not null,
  ai_disease_name text, disease_id uuid references diseases,
  severity text check (severity in ('low','medium','high')),
  ai_confidence numeric, ai_raw jsonb,
  treatment_plan jsonb,        -- รายการขั้นตอน [{step, text, done}]
  status text default 'diagnosed' check (status in ('diagnosed','treating','completed','cancelled')),
  created_at timestamptz default now()
);
create table case_followups (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references diagnosis_cases on delete cascade,
  result_photo_url text, rating int check (rating between 1 and 5),
  outcome text check (outcome in ('cured','improved','no_change','worse')),
  user_note text, confirmed_at timestamptz default now()
);
create table kb_approved (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references diagnosis_cases,
  disease_id uuid references diseases,
  summary text, approved_by uuid references profiles,
  approved_at timestamptz default now()
);

-- เงิน
create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  garden_id uuid references gardens,
  entry_type text not null check (entry_type in ('income','expense')),
  category text, amount numeric not null, note text,
  entry_date date default current_date, source text default 'manual'
);
create table farm_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  name text, variety_id uuid references varieties,
  area_rai numeric, tree_count int, inputs jsonb, result jsonb, summary_text text,
  created_at timestamptz default now()
);

-- แชท และสถิติ
create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null, context jsonb, created_at timestamptz default now()
);
create table popular_questions (
  question text primary key, count int default 1, updated_at timestamptz default now()
);
create table usage_stats (
  id bigserial primary key, event text, user_id uuid, meta jsonb, created_at timestamptz default now()
);
create table mock_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles, channel text, message text, created_at timestamptz default now()
);

-- สร้าง profile อัตโนมัติเมื่อสมัคร
create function handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, full_name, phone, address)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone', new.raw_user_meta_data->>'address');
  return new;
end \$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- ฟังก์ชันเช็กแอดมิน
create function is_admin() returns boolean language sql stable security definer as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- RLS
alter table profiles enable row level security;
alter table plants enable row level security;
alter table varieties enable row level security;
alter table growth_stages enable row level security;
alter table growth_metrics enable row level security;
alter table diseases enable row level security;
alter table plant_diseases enable row level security;
alter table treatments enable row level security;
alter table gardens enable row level security;
alter table garden_logs enable row level security;
alter table reminders enable row level security;
alter table diagnosis_cases enable row level security;
alter table case_followups enable row level security;
alter table kb_approved enable row level security;
alter table ledger_entries enable row level security;
alter table farm_plans enable row level security;
alter table chat_messages enable row level security;
alter table popular_questions enable row level security;
alter table usage_stats enable row level security;
alter table mock_notifications enable row level security;

-- ข้อมูลอ้างอิง: ทุกคนอ่านได้ แอดมินแก้ได้
do $$
declare t text;
begin
  foreach t in array array['plants','varieties','growth_stages','growth_metrics','diseases','plant_diseases','treatments','kb_approved','popular_questions']
  loop
    execute format('create policy "read_%1$s" on %1$s for select using (true)', t);
    execute format('create policy "admin_write_%1$s" on %1$s for all using (is_admin()) with check (is_admin())', t);
  end loop;
end \$$;

-- ข้อมูลของผู้ใช้: เห็นเฉพาะของตัวเอง แอดมินเห็นทั้งหมด
create policy "own_profile" on profiles for all using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
do $$
declare t text;
begin
  foreach t in array array['gardens','reminders','diagnosis_cases','ledger_entries','farm_plans','chat_messages','mock_notifications']
  loop
    execute format('create policy "own_%1$s" on %1$s for all using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid() or is_admin())', t);
  end loop;
end \$$;
create policy "own_garden_logs" on garden_logs for all
  using (exists (select 1 from gardens g where g.id = garden_id and (g.user_id = auth.uid() or is_admin())));
create policy "own_followups" on case_followups for all
  using (exists (select 1 from diagnosis_cases c where c.id = case_id and (c.user_id = auth.uid() or is_admin())));
create policy "insert_stats" on usage_stats for insert with check (true);
create policy "admin_read_stats" on usage_stats for select using (is_admin());

-- Realtime
alter publication supabase_realtime add table plants, varieties, growth_stages, growth_metrics, diseases, treatments;

-- Storage buckets สร้างใน dashboard: case-photos (public), garden-photos (public)
```

### โครงสร้างข้อมูลโรคพืช อธิบายเหตุผล
- `diseases` เก็บข้อมูลมาตรฐานของโรค 1 แถวต่อ 1 โรค
- `plant_diseases` เชื่อมแบบ many-to-many เพราะโรคเดียวเกิดได้หลายพืช
- `treatments` แยกตามระดับความรุนแรง และมีคำเตือนความปลอดภัยทุกแถว
- `diagnosis_cases` เก็บเคสจริง รูป และผล AI รวมถึง `ai_raw` ไว้ตรวจย้อนหลัง
- `case_followups` เก็บการติดตามผลและคะแนน
- `kb_approved` คือเคสที่แอดมินอนุมัติ ใช้เป็น Custom Knowledge Base ให้ Chatbot และหมอพืชค้นก่อนเสมอ

### การนำเข้าข้อมูล
นำเข้า CSV ผ่าน Table Editor ของ Supabase (Import data from CSV) ตามลำดับ plants, varieties, growth_stages, growth_metrics, diseases, plant_diseases, treatments เพราะ foreign key ต้องมีแม่ก่อนลูก

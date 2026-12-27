-- Phase 2: โครงสร้างฐานข้อมูล GIS, PostGIS, ตาราง farm_plots และ Trigger คำนวณพื้นที่เชิงพื้นที่อัตโนมัติ
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- 1. เปิดใช้งาน PostGIS Extension ใน schema extensions (มาตรฐาน Supabase)
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- 2. ตาราง farm_plots สำหรับเก็บขอบเขตแปลง (Polygon) และข้อมูลเฉพาะแปลงเกษตร
create table if not exists public.farm_plots (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plot_name text not null,
  crop_type text not null default 'rubber' check (
    crop_type in ('rubber', 'oil_palm', 'durian', 'fruit', 'vegetable', 'other')
  ),
  variety_name text,
  planting_year int check (planting_year is null or (planting_year >= 1970 and planting_year <= 2100)),
  rubber_phase text not null default 'tapping' check (
    rubber_phase in ('immature', 'tapping', 'old', 'other')
  ),
  province text,
  district text,
  subdistrict text,
  boundary_geojson jsonb,
  geom extensions.geometry(Polygon, 4326),
  centroid extensions.geometry(Point, 4326),
  centroid_lat numeric(9, 6),
  centroid_lon numeric(9, 6),
  calculated_area_rai numeric(10, 2) check (calculated_area_rai is null or calculated_area_rai >= 0),
  area_source text not null default 'polygon' check (
    area_source in ('polygon', 'point_buffer', 'manual')
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_farm_plots_geom
  on public.farm_plots using gist (geom);

create index if not exists idx_farm_plots_centroid
  on public.farm_plots using gist (centroid);

create index if not exists idx_farm_plots_user_garden
  on public.farm_plots (user_id, garden_id);

create index if not exists idx_farm_plots_province_crop
  on public.farm_plots (province, crop_type);

-- 3. Trigger BEFORE INSERT/UPDATE: ตรวจสอบ Polygon GeoJSON, คำนวณ Centroid และคำนวณพื้นที่ (ไร่) ด้วย PostGIS Geography
create or replace function public.sync_farm_plot_spatial_fields()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_raw extensions.geometry;
  v_valid extensions.geometry;
  v_poly extensions.geometry;
  v_center extensions.geometry;
begin
  new.updated_at := now();

  if new.boundary_geojson is not null then
    begin
      v_raw := extensions.ST_SetSRID(
        extensions.ST_GeomFromGeoJSON(new.boundary_geojson::text),
        4326
      );
    exception when others then
      raise exception 'INVALID_GEOJSON: รูปแบบพิกัดขอบเขตแปลง GeoJSON ไม่ถูกต้อง';
    end;

    v_valid := extensions.ST_MakeValid(v_raw);

    if extensions.ST_GeometryType(v_valid) = 'ST_MultiPolygon' then
      v_poly := extensions.ST_GeometryN(v_valid, 1);
    elsif extensions.ST_GeometryType(v_valid) = 'ST_Polygon' then
      v_poly := v_valid;
    else
      raise exception 'INVALID_POLYGON: ขอบเขตแปลงต้องเป็นรูปหลายเหลี่ยมปิด (Polygon) อย่างน้อย 3 จุด';
    end if;

    if v_poly is null or extensions.ST_IsEmpty(v_poly) or extensions.ST_NPoints(v_poly) < 4 then
      raise exception 'INVALID_POLYGON: ขอบเขตแปลงต้องมีจุดมุมอย่างน้อย 3 จุดและไม่ว่างเปล่า';
    end if;

    new.geom := v_poly;
    v_center := extensions.ST_PointOnSurface(v_poly);
    new.centroid := v_center;
    new.centroid_lat := round(extensions.ST_Y(v_center)::numeric, 6);
    new.centroid_lon := round(extensions.ST_X(v_center)::numeric, 6);
    -- 1 ไร่ = 1,600 ตารางเมตร
    new.calculated_area_rai := greatest(
      0.01,
      round((extensions.ST_Area(v_poly::extensions.geography) / 1600.0)::numeric, 2)
    );
    new.boundary_geojson := extensions.ST_AsGeoJSON(v_poly)::jsonb;
  elsif new.centroid_lat is not null and new.centroid_lon is not null then
    new.geom := null;
    new.centroid := extensions.ST_SetSRID(
      extensions.ST_MakePoint(new.centroid_lon::double precision, new.centroid_lat::double precision),
      4326
    );
  else
    new.geom := null;
    new.centroid := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_farm_plot_spatial on public.farm_plots;
create trigger trg_sync_farm_plot_spatial
  before insert or update on public.farm_plots
  for each row execute function public.sync_farm_plot_spatial_fields();

-- 4. Trigger AFTER INSERT/UPDATE/DELETE: ซิงค์พิกัดและพื้นที่รวมกลับไปยังตาราง gardens เดิมเพื่อความเข้ากันได้ย้อนหลัง
create or replace function public.sync_garden_summary_from_plots()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_garden_id uuid := coalesce(new.garden_id, old.garden_id);
  v_sum_rai numeric;
  v_lat numeric;
  v_lon numeric;
begin
  if v_garden_id is null then
    return coalesce(new, old);
  end if;

  select
    round(sum(p.calculated_area_rai)::numeric, 2),
    (array_agg(p.centroid_lat order by p.updated_at desc) filter (where p.centroid_lat is not null))[1],
    (array_agg(p.centroid_lon order by p.updated_at desc) filter (where p.centroid_lon is not null))[1]
  into v_sum_rai, v_lat, v_lon
  from public.farm_plots p
  where p.garden_id = v_garden_id;

  update public.gardens g
  set
    area_rai = coalesce(v_sum_rai, g.area_rai),
    lat = coalesce(v_lat, g.lat),
    lon = coalesce(v_lon, g.lon)
  where g.id = v_garden_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_garden_summary_from_plots on public.farm_plots;
create trigger trg_sync_garden_summary_from_plots
  after insert or update or delete on public.farm_plots
  for each row execute function public.sync_garden_summary_from_plots();

-- 5. RLS Policy สำหรับ farm_plots (เห็นเฉพาะแปลงของตน หรือ admin, และห้ามผูกกับ garden ของผู้อื่น)
alter table public.farm_plots enable row level security;

drop policy if exists "own_farm_plots_select" on public.farm_plots;
create policy "own_farm_plots_select"
  on public.farm_plots for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "own_farm_plots_insert" on public.farm_plots;
create policy "own_farm_plots_insert"
  on public.farm_plots for insert
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from public.gardens g
        where g.id = garden_id and g.user_id = auth.uid()
      )
    )
  );

drop policy if exists "own_farm_plots_update" on public.farm_plots;
create policy "own_farm_plots_update"
  on public.farm_plots for update
  using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from public.gardens g
        where g.id = garden_id and g.user_id = auth.uid()
      )
    )
  );

drop policy if exists "own_farm_plots_delete" on public.farm_plots;
create policy "own_farm_plots_delete"
  on public.farm_plots for delete
  using (user_id = auth.uid() or public.is_admin());

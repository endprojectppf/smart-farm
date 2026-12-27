-- Phase 8 (Cleanup): คงพืชในคลังความรู้ (/library) ไว้เฉพาะ 4 ชนิดหลัก (ยางพารา, ปาล์มน้ำมัน, ทุเรียน, มะม่วง)
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- 1. ปลดการอ้างอิง FK บนตารางอื่นสำหรับพืชที่จะลบออก เพื่อไม่ให้ติด Foreign Key Error
update public.diagnosis_cases
set plant_id = null
where plant_id in (
  select id from public.plants
  where name not in ('ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง')
);

update public.gardens
set variety_id = null
where variety_id in (
  select v.id
  from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name not in ('ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง')
);

update public.farm_plans
set variety_id = null
where variety_id in (
  select v.id
  from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name not in ('ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง')
);

-- 2. ลบพืชส่วนเกินออก (varieties, growth_stages, growth_metrics, plant_diseases ที่ผูกอยู่จะลบตาม cascade และ gardens.plant_id จะตั้งเป็น null อัตโนมัติ)
delete from public.plants
where name not in ('ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง');

-- 3. รับรองว่าสายพันธุ์ของทั้ง 4 พืชหลักมีสถานะอนุมัติพร้อมแสดงในคลังความรู้
update public.varieties
set verified = true, approval_status = 'approved'
where plant_id in (
  select id from public.plants
  where name in ('ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง')
);

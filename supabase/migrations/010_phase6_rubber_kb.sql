-- Phase 6: ฐานข้อมูลองค์ความรู้พืชนำร่องภาคใต้ (ยางพารา ปาล์มน้ำมัน ทุเรียน) พร้อมระยะการเติบโต กราฟเติบโต และโรคยางพารา
-- รันซ้ำได้โดยไม่เกิดข้อผิดพลาด (Idempotent Migration)

-- 1. เพิ่มพืชนำร่องภาคใต้ในตาราง plants (ไม่ลบข้อมูลเดิม)
insert into public.plants (name, category, description, image_url) values
  (
    'ยางพารา',
    'พืชไร่',
    'พืชนำร่องหลักของภาคใต้ เหมาะกับพื้นที่ฝนชุก ดินร่วนระบายน้ำดี ช่วงผลัดใบ (ม.ค.–มี.ค.) ค่า NDVI จะลดลงตามธรรมชาติก่อนแตกใบใหม่',
    null
  ),
  (
    'ปาล์มน้ำมัน',
    'พืชไร่',
    'พืชเศรษฐกิจสำคัญของภาคใต้ ต้องการน้ำสม่ำเสมอตลอดปี ค่าความชื้นใบ NDMI ช่วยเฝ้าระวังภาวะขาดน้ำช่วงแล้งได้ดี',
    null
  )
on conflict (name) do update
set
  category = excluded.category,
  description = excluded.description,
  updated_at = now();

-- 2. เพิ่มสายพันธุ์ยางพาราและปาล์มน้ำมันภาคใต้ (ตั้ง verified = true และ approval_status = 'approved')
insert into public.varieties (
  plant_id, name, trees_per_rai, spacing_m, price_per_tree,
  sunlight, water_note, fertilizer_note, harvest_start_year, description,
  verified, approval_status
)
select
  p.id, v.name, v.trees_per_rai, v.spacing_m, v.price_per_tree,
  v.sunlight, v.water_note, v.fertilizer_note, v.harvest_start_year, v.description,
  true, 'approved'
from (
  values
    (
      'ยางพารา',
      'RRIM 600',
      76,
      '3 x 7 ม.',
      35,
      'แดดจัด (ควรมีปริมาณฝนรวม > 1,250 มม./ปี)',
      'อาศัยน้ำฝนเป็นหลัก ยางเล็กปีแรกควรคลุมโคนรักษาความชื้นช่วงแล้ง (ก.พ.–เม.ย.)',
      'ยางเล็กใส่ 20-8-20 หรือ 15-15-15 ปีละ 2 ครั้ง (ต้นฝนและปลายฝน); ยางเปิดกรีดใส่ 30-5-18 หรือ 20-10-12',
      7,
      'พันธุ์ยอดนิยมในภาคใต้ เปลือกหนา น้ำยางสม่ำเสมอ ปรับตัวเก่ง แต่ต้องเฝ้าระวังโรคใบร่วงและโรครากขาวในช่วงฝนชุก'
    ),
    (
      'ยางพารา',
      'RRIT 251',
      76,
      '3 x 7 ม.',
      40,
      'แดดจัด เหมาะกับพื้นที่ภาคใต้ตอนกลางถึงตอนบน',
      'อาศัยน้ำฝน ระบายน้ำดีเพื่อลดปัญหารากเน่าโคนเน่าช่วงมรสุม',
      'ใส่ปุ๋ยตามอายุ 20-10-12 ร่วมกับปุ๋ยอินทรีย์เพื่อเพิ่มความแข็งแรงของเปลือก',
      7,
      'พันธุ์ให้ผลผลิตน้ำยางสูง เติบโตเร็วในช่วง 1–5 ปีแรก ควรตัดแต่งกิ่งและควบคุมวัชพืชเพื่อให้ทรงพุ่มสม่ำเสมอ (NDVI สูง)'
    ),
    (
      'ยางพารา',
      'PB 235',
      72,
      '3 x 7.5 ม.',
      38,
      'แดดจัด เหมาะกับพื้นที่ลาดเอียงเล็กน้อยระบายน้ำดี',
      'หลีกเลี่ยงพื้นที่น้ำท่วมขังระยะยาว',
      'เน้นโพแทสเซียมเสริมช่วงเปิดกรีดเพื่อป้องกันอาการเปลือกแห้ง',
      6,
      'ทรงพุ่มแน่น เจริญเติบโตทางลำต้นดี เปิดกรีดได้ค่อนข้างเร็ว ระมัดระวังลมแรงหักโค่น'
    ),
    (
      'ปาล์มน้ำมัน',
      'สุราษฎร์ธานี 2',
      22,
      '9 x 9 ม. (สามเหลี่ยมด้านเท่า)',
      140,
      'แดดจัดตลอดวัน ไม่น้อยกว่า 5 ชม./วัน',
      'ต้องการความชื้นดินสม่ำเสมอ หากขาดน้ำนาน > 30 วัน ค่า NDMI จะลดและทะลายฝ่อ',
      'สูตรผสมตามอายุ เน้น N-K และโบรอน/แมกนีเซียม ใส่ปีละ 2–3 ครั้ง',
      3,
      'พันธุ์ลูกผสมจากกรมวิชาการเกษตร ให้ทะลายดก เปอร์เซ็นต์น้ำมันสูง เหมาะกับจังหวัดสุราษฎร์ธานี ชุมพร กระบี่ นครศรีธรรมราช'
    )
) as v(
  plant_name, name, trees_per_rai, spacing_m, price_per_tree,
  sunlight, water_note, fertilizer_note, harvest_start_year, description
)
join public.plants p on p.name = v.plant_name
on conflict (plant_id, name) do update
set
  trees_per_rai = excluded.trees_per_rai,
  spacing_m = excluded.spacing_m,
  price_per_tree = excluded.price_per_tree,
  sunlight = excluded.sunlight,
  water_note = excluded.water_note,
  fertilizer_note = excluded.fertilizer_note,
  harvest_start_year = excluded.harvest_start_year,
  description = excluded.description,
  verified = true,
  approval_status = 'approved',
  updated_at = now();

-- ปรับพันธุ์ทุเรียนหมอนทองให้เป็น approved หากยัง pending เพื่อให้แสดงสถานะพร้อมใช้อ้างอิง
update public.varieties
set verified = true, approval_status = 'approved'
where name in ('หมอนทอง') and verified = false;

-- 3. เพิ่มระยะการเติบโต (growth_stages) พร้อมคำแนะนำตีความดาวเทียมสำหรับยางพารา RRIM 600 & RRIT 251
delete from public.growth_stages
where variety_id in (
  select v.id from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name in ('ยางพารา', 'ปาล์มน้ำมัน')
);

insert into public.growth_stages (
  variety_id, stage_order, stage_name, age_from_month, age_to_month,
  water_l_per_tree_week, fertilizer_formula, fertilizer_g_per_tree, note
)
select
  v.id, s.stage_order, s.stage_name, s.age_from_month, s.age_to_month,
  s.water_l_per_tree_week, s.fertilizer_formula, s.fertilizer_g_per_tree, s.note
from (
  values
    (1, 'ระยะปลูกตั้งตัว (ยางเล็กปี 1–2)', 0, 24, 30, '20-8-20', 180, 'ทรงพุ่มยังไม่ปิด NDVI เฉลี่ย 0.35–0.55 มักมีหญ้าคลุมดินปนในการวัด'),
    (2, 'ระยะก่อนเปิดกรีด (สร้างลำต้นและทรงพุ่ม)', 25, 72, 60, '20-8-20', 450, 'เรือนยอดเริ่มปิด NDVI เพิ่มสู่ 0.60–0.75 หากเป็นหย่อมเหลืองให้ตรวจรากขาวหรือดินขังน้ำ'),
    (3, 'ระยะเปิดกรีดช่วงให้ผลผลิต (ปี 7–20)', 73, 240, 120, '30-5-18', 1000, 'ทรงพุ่มปิดแน่น NDVI ปกติ 0.68–0.85, NDMI > 0.12 (ยกเว้นช่วงผลัดใบ ม.ค.–มี.ค.)'),
    (4, 'ฤดูผลัดใบภาคใต้ (Wintering ม.ค.–มี.ค.)', 73, 300, 80, 'พักกรีด / งดปุ๋ยเคมี', 0, 'ใบแก่ร่วงทั้งแปลงทำให้ NDVI ลดชั่วคราว 0.45–0.62 ถือเป็นธรรมชาติ ไม่ใช่โรคระบาด'),
    (5, 'ระยะยางอายุมาก (เตรียมโค่นปลูกแทน)', 241, 360, 100, '15-15-15', 800, 'เรือนยอดเริ่มโปร่ง ค่า NDVI สูงสุดลดลงเหลือ 0.55–0.70')
) as s(stage_order, stage_name, age_from_month, age_to_month, water_l_per_tree_week, fertilizer_formula, fertilizer_g_per_tree, note)
cross join (
  select v.id from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name = 'ยางพารา' and v.name in ('RRIM 600', 'RRIT 251', 'PB 235')
) v;

insert into public.growth_stages (
  variety_id, stage_order, stage_name, age_from_month, age_to_month,
  water_l_per_tree_week, fertilizer_formula, fertilizer_g_per_tree, note
)
select
  v.id, s.stage_order, s.stage_name, s.age_from_month, s.age_to_month,
  s.water_l_per_tree_week, s.fertilizer_formula, s.fertilizer_g_per_tree, s.note
from (
  values
    (1, 'ระยะปาล์มเล็ก (ก่อนให้ผลผลิต)', 0, 30, 80, '15-15-15', 600, 'ทรงพุ่มยังเปิด NDVI ประมาณ 0.40–0.60'),
    (2, 'ระยะปาล์มสาว–ให้ผลผลิตเต็มที่', 31, 180, 200, '13-13-21 + B', 2500, 'NDVI ปกติ 0.65–0.85, หาก NDMI ต่ำกว่า 0.05 แสดงสัญญาณขาดน้ำส่งผลต่อทลายใน 4–6 เดือนข้างหน้า')
) as s(stage_order, stage_name, age_from_month, age_to_month, water_l_per_tree_week, fertilizer_formula, fertilizer_g_per_tree, note)
cross join (
  select v.id from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name = 'ปาล์มน้ำมัน'
) v;

-- 4. เพิ่มตัวเลข growth_metrics สำหรับวาดกราฟ Recharts บนหน้า /library/:id
insert into public.growth_metrics (
  variety_id, age_year, height_cm, canopy_cm, yield_kg_per_tree,
  water_l_per_week, fertilizer_g_per_year, cost_per_rai
)
select
  v.id, m.age_year, m.height_cm, m.canopy_cm, m.yield_kg_per_tree,
  m.water_l_per_week, m.fertilizer_g_per_year, m.cost_per_rai
from (
  values
    (1, 220, 110, 0, 30, 360, 4800),
    (3, 520, 280, 0, 55, 700, 3200),
    (5, 840, 430, 0, 85, 1100, 3400),
    (7, 1120, 560, 4.2, 110, 1600, 4100),
    (10, 1380, 660, 6.8, 120, 2000, 4400),
    (15, 1580, 720, 7.6, 120, 2200, 4600),
    (20, 1690, 740, 6.5, 115, 1800, 4200),
    (25, 1750, 700, 4.8, 100, 1500, 3800)
) as m(age_year, height_cm, canopy_cm, yield_kg_per_tree, water_l_per_week, fertilizer_g_per_year, cost_per_rai)
cross join (
  select v.id from public.varieties v
  join public.plants p on p.id = v.plant_id
  where p.name = 'ยางพารา' and v.name in ('RRIM 600', 'RRIT 251', 'PB 235')
) v
on conflict (variety_id, age_year) do update
set
  height_cm = excluded.height_cm,
  canopy_cm = excluded.canopy_cm,
  yield_kg_per_tree = excluded.yield_kg_per_tree,
  water_l_per_week = excluded.water_l_per_week,
  fertilizer_g_per_year = excluded.fertilizer_g_per_year,
  cost_per_rai = excluded.cost_per_rai;

-- 5. โรคสำคัญของยางพาราภาคใต้ (เชื่อมโยงกับการตรวจจับความผิดปกติเชิงพื้นที่ในดาวเทียม)
insert into public.diseases (
  name, symptoms, cause, severity_guide, prevention, verified, approval_status
) values
  (
    'โรคใบร่วงชนิดใหม่ยางพารา (Pestalotiopsis / Colletotrichum)',
    'ใบมีจุดแผลสีน้ำตาลเหลืองและร่วงเป็นหย่อมอย่างรวดเร็วในช่วงฤดูฝน ทำให้น้ำยางลดฮวบและค่า NDVI ของแปลงตกลงฉับพลันนอกฤดูผลัดใบ',
    'เชื้อราในกลุ่ม Pestalotiopsis และ Colletotrichum แพร่กระจายรวดเร็วเมื่อฝนตกชุกและความชื้นสะสมสูง',
    'สูง หากปล่อยทิ้งไว้ทรงพุ่มโปร่งและผลผลิตลดลง 30–50%',
    'เก็บใบที่ร่วงทำลายหรือสลายด้วยปุ๋ยหมัก ตัดแต่งกิ่งโปร่ง ใส่ปุ๋ยบำรุงต้นให้สมบูรณ์ และปรึกษาเกษตรอำเภอหรือการยางฯ เมื่อตรวจพบหย่อมร่วงรุนแรง',
    true,
    'approved'
  ),
  (
    'โรครากขาวยางพารา (Rigidoporus microporus)',
    'ใบเหลืองซีดและร่วงเป็นกลุ่มก้อนลามจากต้นหนึ่งไปยังต้นข้างเคียง พบเส้นใยสีขาวบนรากแก้วหรือโคนต้น ดาวเทียมมักพบเป็นจุด NDVI ต่ำต่อเนื่อง (Patch Stress)',
    'เชื้อราในดินที่หลงเหลือจากตอไม้เก่าและความชื้นสูง',
    'สูง ต้นยืนต้นตายและลามเป็นวงกว้างในแปลง',
    'ขุดร่องกั้นแยกต้นที่เป็นโรคออกจากต้นปกติ ถากทำความสะอาดโคนและกำจัดตอซากไม้เก่า ตรวจแปลงบริเวณจุดที่ดาวเทียมแจ้งเตือนซ้ำ ๆ',
    true,
    'approved'
  ),
  (
    'โรคหน้ากรีดเน่า / เส้นดำ (Phytophthora)',
    'เปลือกบริเวณรอยกรีดช้ำเน่าเป็นสีดำ มีรอยบุ๋ม น้ำยางไหลน้อยลงในช่วงฝนตกชุกต่อเนื่อง',
    'เชื้อรา Phytophthora เข้าทำลายแผลกรีดที่มีน้ำขังและมีความชื้นสูง',
    'ปานกลาง–สูง กระทบคุณภาพหน้ากรีดระยะยาว',
    'หลีกเลี่ยงการกรีดขณะเปลือกเปียกฝน ตัดแต่งกิ่งล่างให้ลมโกรก ระบายน้ำออกจากแปลง',
    true,
    'approved'
  )
on conflict (name) do update
set
  symptoms = excluded.symptoms,
  cause = excluded.cause,
  severity_guide = excluded.severity_guide,
  prevention = excluded.prevention,
  verified = true,
  approval_status = 'approved';

-- 6. เพิ่มยางพาราและปาล์มน้ำมันลงตาราง crops สำหรับเครื่องคำนวณ (/calculator)
insert into public.crops (
  name_th, category, row_spacing_m, col_spacing_m, trees_per_rai,
  price_per_tree, fertilizer_g_per_tree, water_l_per_tree_day,
  yield_kg_per_rai, harvest_days, note
) values
  ('ยางพารา (RRIM 600 / RRIT 251)', 'พืชไร่', 7.0, 3.0, 76, 35, 500, 15.0, 260, 2555, 'ระยะปลูกมาตรฐาน 3x7 ม. ประมาณ 76 ต้น/ไร่ เปิดกรีดปีที่ 7'),
  ('ปาล์มน้ำมัน (สุราษฎร์ธานี 2)', 'พืชไร่', 9.0, 9.0, 22, 140, 1200, 35.0, 3200, 1095, 'ระยะปลูก 9x9 ม. สามเหลี่ยมด้านเท่า 22 ต้น/ไร่')
on conflict (name_th) do nothing;

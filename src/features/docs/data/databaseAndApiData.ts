import type { DbTableDoc, EdgeFunctionDoc } from '../types'

export const MIGRATIONS_LIST = [
  { order: 1, file: 'supabase/migrations/001_init.sql', desc: 'โครงสร้างฐานข้อมูลหลัก 19 ตาราง, Indexes, ฟังก์ชัน handle_new_user(), is_admin() และ RLS พื้นฐาน' },
  { order: 2, file: 'supabase/migrations/002_fix_auth_trigger_search_path.sql', desc: 'กำหนด SET search_path = public ให้ handle_new_user() และ is_admin() เพื่อความปลอดภัยและแก้ trigger error ตอนสมัคร' },
  { order: 3, file: 'supabase/migrations/003_garden.sql', desc: 'เพิ่มคอลัมน์ plant_id, location_note, photo_url ใน gardens และตั้ง Storage Bucket/Policy สำหรับ garden-photos' },
  { order: 4, file: 'supabase/seed/plants.sql', desc: 'ข้อมูลพืชตัวอย่าง 10 ชนิด พร้อมสายพันธุ์ (verified=false) และ growth_stages สำหรับคลังความรู้' },
  { order: 5, file: 'supabase/migrations/004_storage_case_photos.sql', desc: 'ตั้งนโยบาย RLS บน storage.objects สำหรับ bucket case-photos (ดูได้ทุกคน, อัปโหลด/ลบเฉพาะโฟลเดอร์เจ้าของ)' },
  { order: 6, file: 'supabase/migrations/005_crops_calculator.sql', desc: 'สร้างตาราง crops พร้อม RLS (ทุกคนอ่านได้, แอดมินแก้ไข) และ Seed ข้อมูลพืชไทย 22 ชนิดพร้อมค่าแนะนำเครื่องคำนวณ' },
  { order: 7, file: 'supabase/migrations/006_admin_approvals.sql', desc: 'เพิ่มฟิลด์ approval_status, rejection_reason, submitted_by, previous_snapshot, สร้างตาราง approval_logs และ RPC 3 ตัวของแอดมิน' },
  { order: 8, file: 'supabase/migrations/007_phase1_security_telemetry.sql', desc: 'จำกัด usage_stats เฉพาะสมาชิก, สร้าง telemetry_events (PII stripped), ai_request_logs, RPC get_admin_analytics_summary / get_admin_system_health' },
  { order: 9, file: 'supabase/migrations/008_phase2_gis_postgis.sql', desc: 'เปิด PostGIS, สร้างตาราง farm_plots (polygon, centroid, calculated_area_rai), GIST index และ Trigger ซิงค์ gardens' },
  { order: 10, file: 'supabase/migrations/009_phase3_4_5_satellite_geoai.sql', desc: 'สร้าง 5 ตารางดาวเทียม+GeoAI, Private Bucket satellite-previews และ get_admin_satellite_overview()' },
  { order: 11, file: 'supabase/migrations/010_phase6_rubber_kb.sql', desc: 'Seed พืชนำร่องภาคใต้ (ยางพารา RRIM 600/RRIT 251/PB 235, ปาล์มน้ำมัน), โรคยางภาคใต้ 3 โรค และ growth_metrics' },
  { order: 12, file: 'supabase/migrations/011_phase8_trim_library_4_plants.sql', desc: 'คงพืชในคลังความรู้ /library ไว้ 4 ชนิดหลัก (ยางพารา, ปาล์มน้ำมัน, ทุเรียน, มะม่วง — สอดคล้อง seed/plants.sql และ 005)' },
  { order: 13, file: 'supabase/migrations/012_technical_review_geoai_quality.sql', desc: 'REVOKE/GRANT RPC อนุมัติ, ปรับ case-photos และ garden-photos เป็น Private Buckets, เพิ่ม Baseline metadata และระบบตรวจคุณภาพ Ground Truth ภาคสนาม' },
]

export const DB_TABLES: DbTableDoc[] = [
  // กลุ่ม 1: ผู้ใช้และการแจ้งเตือน
  {
    group: 'ผู้ใช้และการแจ้งเตือน',
    name: 'profiles',
    migration: '001, 002',
    columns: 'id (uuid PK -> auth.users), full_name (text), phone (text), address (text), role (user|admin), notify_channel (app|line|sms), font_scale (numeric), theme (text), created_at',
    relationsAndRls: 'RLS (own_profile): อ่าน/แก้ไขเฉพาะเจ้าของ (auth.uid() = id) หรือ is_admin()',
  },
  {
    group: 'ผู้ใช้และการแจ้งเตือน',
    name: 'mock_notifications',
    migration: '001',
    columns: 'id (uuid PK), user_id (uuid -> profiles), channel (text), message (text), created_at',
    relationsAndRls: 'RLS (own_mock_notifications): อ่าน/เพิ่มเฉพาะเจ้าของหรือ is_admin() (ใช้เก็บผลแจ้งเตือนจำลอง & ผลอนุมัติ)',
  },

  // กลุ่ม 2: คลังความรู้พืชและเครื่องคำนวณ
  {
    group: 'คลังความรู้และเครื่องคำนวณ',
    name: 'plants',
    migration: '001',
    columns: 'id (uuid PK), name (text unique), category (พืชไร่|พืชสวน), description, image_url, search (tsvector), updated_at',
    relationsAndRls: 'RLS: ทุกคนอ่านได้ (read_plants), เพิ่ม/แก้ไข/ลบ เฉพาะ is_admin()',
  },
  {
    group: 'คลังความรู้และเครื่องคำนวณ',
    name: 'varieties',
    migration: '001, 006',
    columns: 'id (uuid PK), plant_id (-> plants), name, trees_per_rai (int), spacing_m, price_per_tree (numeric), sunlight, water_note, fertilizer_note, harvest_start_year, description, verified (bool), approval_status, rejection_reason, submitted_by, previous_snapshot (jsonb), updated_at',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin() หรือผ่าน process_approval()',
  },
  {
    group: 'คลังความรู้และเครื่องคำนวณ',
    name: 'growth_stages',
    migration: '001',
    columns: 'id (uuid PK), variety_id (-> varieties), stage_order (int), stage_name, age_from_month, age_to_month, water_l_per_tree_week, fertilizer_formula, fertilizer_g_per_tree, note',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin()',
  },
  {
    group: 'คลังความรู้และเครื่องคำนวณ',
    name: 'growth_metrics',
    migration: '001',
    columns: 'id (uuid PK), variety_id (-> varieties), age_year, height_cm, canopy_cm, yield_kg_per_tree, water_l_per_week, fertilizer_g_per_year, cost_per_rai',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin() (เตรียมไว้สำหรับกราฟ Recharts)',
  },
  {
    group: 'คลังความรู้และเครื่องคำนวณ',
    name: 'crops',
    migration: '005',
    columns: 'id (uuid PK), name_th (text unique), category (พืชไร่|พืชสวน|ผักสวนครัว|ไม้ผล), row_spacing_m, col_spacing_m, trees_per_rai, price_per_tree, fertilizer_g_per_tree, water_l_per_tree_day, yield_kg_per_rai, harvest_days, note, created_at',
    relationsAndRls: 'Seed 22 ชนิดพืชไทย; RLS: ทุกคนอ่านได้ (read_crops), แก้ไขเฉพาะ is_admin()',
  },

  // กลุ่ม 3: สวนและกิจกรรม
  {
    group: 'สวนและกิจกรรม',
    name: 'gardens',
    migration: '001, 003',
    columns: 'id (uuid PK), user_id (-> profiles), name, plant_id (-> plants), variety_id (-> varieties), area_rai, tree_count, planted_on (date), location_note, photo_url, lat, lon, created_at',
    relationsAndRls: 'RLS (own_gardens): user_id = auth.uid() หรือ is_admin()',
  },
  {
    group: 'สวนและกิจกรรม',
    name: 'garden_logs',
    migration: '001',
    columns: 'id (uuid PK), garden_id (-> gardens), log_type (water|fertilize|medicine|harvest|note), amount, unit, note, photo_url, logged_at',
    relationsAndRls: 'RLS (own_garden_logs): ตรวจสอบผ่านความเป็นเจ้าของในตาราง gardens หรือ is_admin()',
  },
  {
    group: 'สวนและกิจกรรม',
    name: 'reminders',
    migration: '001',
    columns: 'id (uuid PK), user_id (-> profiles), garden_id (-> gardens), type, title, due_at, repeat_days, done (bool), source',
    relationsAndRls: 'RLS (own_reminders): เจ้าของหรือ is_admin() (สคีมารองรับส่วนขยาย)',
  },

  // กลุ่ม 4: โรคพืชและหมอพืช AI
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'diseases',
    migration: '001, 006',
    columns: 'id (uuid PK), name (unique), symptoms, cause, severity_guide, prevention, image_url, verified (bool), approval_status, rejection_reason, submitted_by, previous_snapshot (jsonb), search',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin()',
  },
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'plant_diseases',
    migration: '001',
    columns: 'plant_id (-> plants), disease_id (-> diseases)',
    relationsAndRls: 'Composite PK; RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin()',
  },
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'treatments',
    migration: '001',
    columns: 'id, disease_id (-> diseases), severity, method, chemical_name, dosage, safety_warning, duration_days, step_order',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin()',
  },
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'diagnosis_cases',
    migration: '001, 006',
    columns: 'id (uuid PK), user_id (-> profiles), garden_id, plant_id, image_url, ai_disease_name, disease_id, severity, ai_confidence, ai_raw (jsonb รวม user_symptoms), treatment_plan, status, approval_status, rejection_reason, created_at',
    relationsAndRls: 'RLS (own_diagnosis_cases): เจ้าของหรือ is_admin()',
  },
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'case_followups',
    migration: '001',
    columns: 'id, case_id (-> diagnosis_cases), result_photo_url, rating, outcome, user_note, confirmed_at',
    relationsAndRls: 'RLS (own_followups): ตรวจผ่านเจ้าของ diagnosis_cases หรือ is_admin()',
  },
  {
    group: 'โรคพืชและหมอพืช AI',
    name: 'kb_approved',
    migration: '001',
    columns: 'id (uuid PK), case_id (-> diagnosis_cases unique), disease_id, summary, approved_by (-> profiles), approved_at',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin() (อัปเดตอัตโนมัติใน process_approval เมื่ออนุมัติเคส)',
  },

  // กลุ่ม 5: การเงิน วางแผน แชต สถิติ และ Audit Log
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'ledger_entries',
    migration: '001',
    columns: 'id (uuid PK), user_id (-> profiles), garden_id, entry_type (income|expense), category, amount (numeric), note, entry_date (date), source (manual|voice)',
    relationsAndRls: 'RLS (own_ledger_entries): เจ้าของหรือ is_admin()',
  },
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'farm_plans',
    migration: '001',
    columns: 'id (uuid PK), user_id (-> profiles), name, variety_id (-> varieties), area_rai, tree_count, inputs (jsonb), result (jsonb), summary_text, created_at',
    relationsAndRls: 'RLS (own_farm_plans): เจ้าของหรือ is_admin()',
  },
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'chat_messages',
    migration: '001',
    columns: 'id (uuid PK), user_id (-> profiles), role (user|assistant), content, context (jsonb), created_at',
    relationsAndRls: 'RLS (own_chat_messages): เจ้าของหรือ is_admin()',
  },
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'popular_questions',
    migration: '001',
    columns: 'question (text PK), count (int), updated_at',
    relationsAndRls: 'RLS: ทุกคนอ่านได้, แก้ไขเฉพาะ is_admin()',
  },
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'usage_stats',
    migration: '001',
    columns: 'id (bigserial PK), event (text), user_id (uuid), meta (jsonb), created_at',
    relationsAndRls: 'RLS: เพิ่มข้อมูลได้, อ่านเฉพาะ is_admin()',
  },
  {
    group: 'การเงิน แชต และ Audit Log',
    name: 'approval_logs',
    migration: '006',
    columns: 'id (uuid PK), item_type (variety|disease|diagnosis_case), item_id (uuid), admin_id (-> profiles), action (approved|rejected), reason (text), created_at',
    relationsAndRls: 'RLS: select และ insert เฉพาะ is_admin() เพื่อบันทึกประวัติการตรวจสอบถาวร',
  },
]

export const SQL_FUNCTIONS_AND_BUCKETS = {
  functions: [
    { name: 'handle_new_user()', file: '001, 002', role: 'Trigger AFTER INSERT on auth.users — สร้างแถวเริ่มต้นใน profiles (role="user") พร้อม SET search_path = public' },
    { name: 'is_admin()', file: '001, 002', role: 'Security Definer Function คืน true เมื่อ auth.uid() มี profiles.role = "admin" ใช้ในทุก RLS และ RPC' },
    { name: 'get_admin_approval_queue()', file: '006', role: 'RPC คืนรายการจาก varieties, diseases, diagnosis_cases พร้อมชื่อ/อีเมลผู้ส่งและ previous_snapshot (ปฏิเสธ FORBIDDEN ถ้าไม่ใช่ admin)' },
    { name: 'get_admin_approval_logs(p_item_type, p_item_id)', file: '006', role: 'RPC คืนประวัติการตรวจย้อนหลังพร้อมชื่อแอดมินผู้ตรวจ (ตรวจ is_admin())' },
    { name: 'process_approval(p_item_type, p_item_id, p_action, p_reason)', file: '006', role: 'RPC Transaction เดียว: ตรวจ is_admin(), บังคับเหตุผลเมื่อ rejected, อัปเดตตารางเป้าหมาย, อัปเดต kb_approved, Insert approval_logs และแจ้งเตือนเข้า mock_notifications' },
  ],
  buckets: [
    { name: 'garden-photos', access: 'Private Bucket (012 ปรับจาก Public ใน 003)', policy: 'อ่าน/อัปโหลด/แก้ไข/ลบ เฉพาะ auth.uid()::text = folder แรก หรือ is_admin() (ใช้ Signed URL)' },
    { name: 'case-photos', access: 'Private Bucket (012 ปรับจาก Public ใน 004)', policy: 'อ่าน/อัปโหลด/ลบ เฉพาะ auth.uid()::text = folder แรก หรือ is_admin() (ใช้ Signed URL)' },
    { name: 'satellite-previews', access: 'Private Bucket (009)', policy: 'เก็บภาพพรีวิว NDVI และภาพตรวจภาคสนาม — อ่าน/อัปโหลดเฉพาะเจ้าของหรือ is_admin()' },
  ],
}

export const EDGE_FUNCTIONS_DATA: EdgeFunctionDoc[] = [
  {
    name: 'chat (แชตผู้ช่วยสวน RAG + SSE Streaming)',
    url: '${VITE_SUPABASE_URL}/functions/v1/chat',
    authRequirement: 'Authorization Bearer Session/Anon Key + CORS Origin *',
    secrets: ['GEMINI_API_KEY'],
    limitsAndValidation: [
      'ตั้งค่า GEMINI_MODEL = "gemini-4-hydrogen" + FALLBACK_MODELS (2.5-flash, 2.5-flash-lite, 2.0-flash, 2.0-flash-lite, gemini-flash-latest) + discoverGeminiModels()',
      'ตั้งค่า thinkingLevel: "LOW" (หรือ thinkingBudget ต่ำสำหรับ 2.5), MAX_OUTPUT_TOKENS = 2048 และจับเวลาด้วย console.time',
      'จำกัดประวัติสนทนา MAX_HISTORY_MESSAGES = 8 ข้อความล่าสุด และกรอง part ที่เป็น thought ออกจากสตรีม SSE',
    ],
    requestExample: `{
  "message": "พริกปลูกระยะห่างเท่าไหร่",
  "contextText": "- พริก (พืชสวน): พืชผักสวนครัวยอดนิยม...",
  "history": [
    { "role": "user", "content": "สวัสดี" },
    { "role": "assistant", "content": "สวัสดีครับ มีอะไรให้ช่วยเรื่องสวนไหมครับ" }
  ]
}`,
    responseExample: `Content-Type: text/event-stream
data: {"delta":"พริกนิยมปลูกระยะห่างระหว่างต้นประมาณ "}
data: {"delta":"50 ซม. และระหว่างแถว 75-100 ซม. ครับ"}
data: {"done":true,"model":"gemini-4-hydrogen"}`,
    errorCodes: '400 (กรุณาพิมพ์คำถาม) | 503 AI_NOT_CONFIGURED ("ระบบ AI ยังไม่พร้อมใช้งาน") | 502/500 GEMINI_ERROR ("ระบบ AI ยังไม่พร้อมใช้งาน")',
    sourceFile: 'supabase/functions/chat/index.ts',
  },
  {
    name: 'diagnose (วินิจฉัยโรคพืชจากรูป + อาการเพิ่มเติม)',
    url: '${VITE_SUPABASE_URL}/functions/v1/diagnose',
    authRequirement: 'Authorization Bearer Session/Anon Key + CORS Origin *',
    secrets: ['GEMINI_API_KEY'],
    limitsAndValidation: [
      'รับภาพ JPEG ที่ย่อด้านยาวสุด <= 1024px จากหน้าเว็บ พร้อม plantName และ symptoms (จำกัด MAX_SYMPTOMS_LENGTH = 500 ตัวอักษร)',
      'บังคับตอบ Structured JSON (responseMimeType: "application/json" + DIAGNOSE_SCHEMA), thinkingLevel: "LOW", timeout 15s/โมเดล',
      'หากคำตอบว่างหรือ Parse JSON ไม่ได้ จะ console.error ผลดิบที่เซิร์ฟเวอร์ (ไม่พิมพ์ key) และส่ง error ภาษาไทยกลับหน้าเว็บ',
    ],
    requestExample: `{
  "imageBase64": "<base64-jpeg-string>",
  "mimeType": "image/jpeg",
  "plantName": "พริก",
  "symptoms": "ใบหงิกงอมีจุดสีเหลืองใต้ใบ"
}`,
    responseExample: `{
  "disease_name": "โรคใบจุดและไรขาวเบื้องต้น",
  "severity": "medium",
  "confidence": 0.85,
  "steps": [
    "เด็ดใบที่มีอาการรุนแรงออกจากแปลงเพื่อลดการแพร่กระจาย",
    "หลีกเลี่ยงการรดน้ำโดนใบในช่วงเย็นและเพิ่มการระบายอากาศ"
  ]
}`,
    errorCodes: '400 INVALID_INPUT | 503 AI_NOT_CONFIGURED | 502 EMPTY_AI_RESPONSE / INVALID_AI_JSON / GEMINI_ERROR | 500 INTERNAL_ERROR',
    sourceFile: 'supabase/functions/diagnose/index.ts',
  },
  {
    name: 'parse-ledger (แยกข้อความ/เสียงเป็นรายการบัญชีครัวเรือน)',
    url: '${VITE_SUPABASE_URL}/functions/v1/parse-ledger',
    authRequirement: 'บังคับ Header Authorization: Bearer <user_jwt_token> (ตรวจด้วย auth.getUser())',
    secrets: ['GEMINI_API_KEY', 'SUPABASE_URL', 'SUPABASE_ANON_KEY (ระบบฉีดอัตโนมัติ)'],
    limitsAndValidation: [
      'Rate Limit: สูงสุด 10 คำขอ/นาที ต่อผู้ใช้ (RATE_LIMIT_WINDOW_MS = 60,000 ms)',
      'จำกัดอินพุต: ข้อความ <= 1,000 ตัวอักษร (MAX_TEXT_LENGTH) หรือเสียง base64 ชั่วคราว <= 2 MB (ไม่บันทึกลง Storage)',
      'Server Validation: amount > 0, วันที่รูปแบบ YYYY-MM-DD (ไม่เกินอนาคต +1 วัน), ตีความเลขไทย/วันที่ภาษาพูด, และห้ามบันทึกลง DB โดยตรง',
    ],
    requestExample: `{
  "text": "เมื่อวานซื้อปุ๋ยสองร้อยห้าสิบบาท วันนี้ขายผักได้แปดร้อย",
  "currentDate": "2026-12-20",
  "timezone": "Asia/Bangkok",
  "incomeCategories": ["ขายผลผลิต", "เงินอุดหนุน/อื่น ๆ"],
  "expenseCategories": ["ค่ากล้าพันธุ์", "ค่าปุ๋ย", "ค่ายา/สารบำรุง", "ค่าแรง", "ค่าน้ำ/ไฟฟ้า", "อื่น ๆ"]
}`,
    responseExample: `{
  "entries": [
    { "date": "2026-12-19", "type": "expense", "category": "ค่าปุ๋ย", "description": "ซื้อปุ๋ย", "amount": 250, "confidence": 0.96 },
    { "date": "2026-12-20", "type": "income", "category": "ขายผลผลิต", "description": "ขายผัก", "amount": 800, "confidence": 0.97 }
  ],
  "unclear": []
}`,
    errorCodes: '401 UNAUTHORIZED | 429 RATE_LIMITED | 400 EMPTY_INPUT / TEXT_TOO_LONG / AUDIO_TOO_LARGE | 503 AI_NOT_CONFIGURED | 502 GEMINI_ERROR',
    sourceFile: 'supabase/functions/parse-ledger/index.ts',
  },
]

export const EXTERNAL_PUBLIC_APIS = [
  {
    name: 'Open-Meteo Weather Forecast API',
    endpoint: 'https://api.open-meteo.com/v1/forecast',
    usage: 'ดึง current (temperature_2m, relative_humidity_2m, weather_code, wind_speed_10m) และ daily 7 วัน (timezone Asia/Bangkok)',
    keyRequired: 'ไม่ต้องใช้ API Key (ฟรีทั้งฝั่งพัฒนาและใช้งานจริง)',
    sourceFile: 'src/lib/weather.ts',
  },
  {
    name: 'OpenStreetMap Nominatim Reverse Geocoding',
    endpoint: 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=th',
    usage: 'แปลงพิกัด lat/lon เป็นตำบล/แขวง, อำเภอ/เขต, จังหวัด, ประเทศ ภาษาไทย พร้อมแคช localStorage (< 0.001 องศา) และ Rate Limit >= 1,000 ms',
    keyRequired: 'ไม่ต้องใช้ API Key (เคารพ Rate Limit 1 ครั้ง/วินาที)',
    sourceFile: 'src/features/weather/api.ts',
  },
]

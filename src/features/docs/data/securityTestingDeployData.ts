import type { ManualTestCaseDoc } from '../types'

export const ROUTE_PERMISSIONS_MATRIX = [
  { path: '/ (หน้าแรก)', guest: 'ดูได้ (อากาศ + เมนูลัด)', user: 'ดูได้ (+ สรุปสวน + เตือนรดน้ำ)', admin: 'ดูได้ทั้งหมด', guard: '-' },
  { path: '/library, /library/:id', guest: 'ดูได้', user: 'ดูได้ + เพิ่มลงสวน', admin: 'ดูได้ + เพิ่มลงสวน', guard: '-' },
  { path: '/weather, /calculator, /docs, /more', guest: 'ดูได้', user: 'ดูได้', admin: 'ดูได้', guard: '-' },
  { path: '/auth', guest: 'สมัคร / เข้าสู่ระบบ', user: 'ดูโปรไฟล์ + ออกจากระบบ', admin: 'ดูโปรไฟล์ + ออกจากระบบ', guard: '-' },
  { path: '/settings', guest: 'ปรับธีม / ขนาดตัวอักษร', user: '+ แก้โปรไฟล์ + แจ้งเตือน', admin: '+ แก้โปรไฟล์ + แจ้งเตือน', guard: 'ป้องกันส่วนแก้โปรไฟล์' },
  { path: '/garden, /garden/*', guest: 'ส่งไป /auth', user: 'CRUD สวนของตนเอง', admin: 'CRUD ตามสิทธิ์ RLS', guard: 'RequireAuth + RLS' },
  { path: '/doctor, /plantdoctor, /chat', guest: 'ส่งไป /auth', user: 'ใช้งานเคส/แชตของตนเอง', admin: 'ใช้งานของตนเอง', guard: 'RequireAuth + RLS' },
  { path: '/ledger, /planner', guest: 'ส่งไป /auth', user: 'CRUD บัญชี/แผนของตนเอง', admin: 'CRUD ของตนเอง', guard: 'RequireAuth + RLS' },
  { path: '/admin', guest: 'ส่งไป /auth', user: 'ถูกส่งกลับ / ทันที', admin: 'จัดการพืช/โรค + คิวอนุมัติ', guard: 'RequireAdmin + is_admin()' },
]

export const DB_PERMISSIONS_MATRIX = [
  { group: 'plants, varieties, crops, diseases, growth_stages, kb_approved', guest: 'อ่าน (SELECT)', user: 'อ่าน (SELECT)', admin: 'อ่าน + เพิ่ม/แก้ไข/ลบ (is_admin())' },
  { group: 'gardens, garden_logs, diagnosis_cases, ledger_entries, farm_plans, chat_messages, mock_notifications', guest: 'ไม่มีสิทธิ์', user: 'อ่าน/เขียนเฉพาะของตน (user_id = auth.uid())', admin: 'เข้าถึงตามนโยบาย RLS (is_admin())' },
  { group: 'approval_logs', guest: 'ไม่มีสิทธิ์', user: 'ไม่มีสิทธิ์', admin: 'อ่านและบันทึกเท่านั้น (is_admin())' },
  { group: 'RPC: get_admin_approval_queue, get_admin_approval_logs, process_approval', guest: 'ปฏิเสธ (FORBIDDEN)', user: 'ปฏิเสธ (FORBIDDEN)', admin: 'อนุญาต (is_admin())' },
]

export const SECURITY_MEASURES = [
  {
    title: '1. การจัดการ API Key และ Secrets',
    points: [
      'ฝั่งเบราว์เซอร์ (.env) ใช้เฉพาะ VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY (Public key ที่ปลอดภัยภายใต้ RLS)',
      'GEMINI_API_KEY เก็บเป็น Secret บน Supabase Edge Functions เท่านั้น ห้ามฝังในโค้ด React ห้ามใส่ในเอกสาร และห้ามพิมพ์ลง console.log / console.error',
      'ไฟล์ .env และ .env.* ถูกกันไว้ใน .gitignore และเตรียมไฟล์แม่แบบ .env.example (ไม่มีค่าจริง)',
    ],
  },
  {
    title: '2. Row Level Security (RLS) และสิทธิ์ฝั่งเซิร์ฟเวอร์',
    points: [
      'เปิดใช้ Row Level Security (RLS) ครบทั้ง 22 ตารางใน PostgreSQL',
      'ข้อมูลส่วนตัวของผู้ใช้ถูกจำกัดด้วยเงื่อนไข user_id = auth.uid() ป้องกันการขอดูหรือแก้ไขข้อมูลข้ามบัญชี',
      'ระบบแอดมินตรวจทั้ง RequireAdmin (UI) และ if not public.is_admin() ใน RPC ทุกตัว (get_admin_approval_queue, get_admin_approval_logs, process_approval)',
      'ฟังก์ชัน Trigger และ Helper (handle_new_user, is_admin) กำหนด SET search_path = public ชัดเจน (002)',
    ],
  },
  {
    title: '3. ความปลอดภัยของ Edge Functions, ไฟล์เสียง และรูปภาพ',
    points: [
      'parse-ledger ตรวจสอบ JWT ผ่าน supabase.auth.getUser(), จำกัด Rate Limit 10 ครั้ง/นาที, ข้อความ <= 1,000 ตัวอักษร, เสียง <= 2 MB และไม่เก็บไฟล์เสียงถาวร',
      'Storage Policies (garden-photos, case-photos, satellite-previews) ปรับเป็น Private Bucket ทั้งหมด (ตั้งแต่ 012) อนุญาตเฉพาะโฟลเดอร์ auth.uid()::text หรือ is_admin() และเปิดผ่าน Signed URL',
      'หน้า PlantDoctorPage แสดงคำเตือนเสมอว่าเป็นคำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโดยผู้เชี่ยวชาญ พร้อมคำเตือนความปลอดภัยเมื่อใช้สารเคมี',
      'การขอสิทธิ์ไมโครโฟน (Web Speech / MediaRecorder) และ GPS บนมือถือต้องทำงานภายใต้ HTTPS (หรือ localhost) เท่านั้น',
    ],
  },
]

export const PERFORMANCE_METRICS = [
  { metric: 'ค่าใช้จ่ายโครงสร้างพื้นฐาน', value: '0 บาท (Free Tier)', detail: 'Supabase Free, Vercel Hobby, Open-Meteo (ไม่ใช้ key), OSM Nominatim (ไม่ใช้ key), Web Speech API' },
  { metric: 'การบีบอัดรูปภาพฝั่งผู้ใช้', value: '<= 1024px / 1280px', detail: 'หมอพืชย่อ JPEG <= 1024px (quality 0.8); สวนย่อ <= 1280px (quality 0.85) ลดแบนด์วิดท์และเวลารอ AI' },
  { metric: 'ความเร็วตอบสนอง AI (Chat/Diagnose/Voice)', value: 'LOW Thinking + SSE', detail: 'ตั้ง thinkingLevel: "LOW", maxOutputTokens: 2048, chat ส่งประวัติ 8 ข้อความล่าสุดแบบ SSE Streaming, มี Fallback Models + console.time' },
  { metric: 'การลด Request ซ้ำซ้อน', value: 'Cache & Rate Limit', detail: 'TanStack Query staleTime 5-15 นาที; Nominatim แคชพิกัด (< 110 ม.) + Rate limit 1 วิ; parse-ledger จำกัด 10/นาที' },
  { metric: 'PWA Offline Support', value: 'vite-plugin-pwa v2.0.0', detail: 'สร้าง Service Worker (dist/sw.js) แคชหน้าเว็บและ Assets ให้โหลดซ้ำรวดเร็วและเปิดดูเอกสาร/เครื่องคำนวณออฟไลน์ได้' },
]

export const SETUP_DEPLOY_STEPS = [
  {
    step: 'ขั้นที่ 1: เตรียมโปรเจกต์ในเครื่อง (Local)',
    commands: ['npm install', 'คัดลอก .env.example เป็น .env แล้วใส่ VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY', 'npm run dev', 'npx tsc --noEmit && npm run lint && npm run build'],
  },
  {
    step: 'ขั้นที่ 2: ตั้งค่าฐานข้อมูลและ Storage บน Supabase',
    commands: [
      'รัน SQL ตามลำดับใน SQL Editor: 001 -> 002 -> 003 -> seed/plants.sql -> 004 -> 005 -> 006 -> 007 -> 008 (PostGIS) -> 009 (Satellite/GeoAI) -> 010 (Rubber KB) -> 011 (Keep 4 core plants) -> 012 (Private Storage, Baseline & Ground-Truth QC)',
      'ตรวจ Storage Buckets: garden-photos, case-photos, และ satellite-previews เป็น Private ทั้งหมดใน 012 (เข้าถึงผ่าน Signed URL เท่านั้น)',
      'สมัครสมาชิกผ่าน /auth แล้วตั้งแอดมินคนแรกด้วย SQL: update profiles set role = \'admin\' where id = (select id from auth.users where email = \'อีเมลของคุณ\');',
    ],
  },
  {
    step: 'ขั้นที่ 3: ตั้ง Secret และ Deploy Edge Functions',
    commands: [
      'npx supabase login',
      'npx supabase link --project-ref <project-ref>',
      'npx supabase secrets set GEMINI_API_KEY=<คีย์จาก_Google_AI_Studio>',
      'npx supabase secrets set CDSE_CLIENT_ID=<client_id> CDSE_CLIENT_SECRET=<client_secret> (ตัวเลือกสำหรับดาวเทียม CDSE จริง)',
      'npx supabase functions deploy chat diagnose parse-ledger satellite-sync geoai-analyze',
    ],
  },
  {
    step: 'ขั้นที่ 4: Deploy ขึ้น Vercel (Production HTTPS)',
    commands: [
      'Push โค้ดขึ้น GitHub (ตรวจ .gitignore กัน .env และ node_modules แล้ว)',
      'ตั้ง Environment Variables บน Vercel: VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY',
      'กด Deploy (มี vercel.json รองรับ React Router Rewrite ทุกเส้นทาง) และนำ URL HTTPS ไปใส่ใน Supabase Auth Site URL',
    ],
  },
]

export const MANUAL_TEST_CASES: ManualTestCaseDoc[] = [
  { id: 'T-01', module: 'Layout & BackButton', steps: 'เปิดทุกหน้าย่อยที่ความกว้าง 375px และกด Tab/Enter ที่ปุ่มย้อนกลับ', expected: 'มีปุ่ม "ย้อนกลับ" มุมบนซ้ายสูง >= 44px กดด้วยคีย์บอร์ดได้ และไม่มี Horizontal Scroll' },
  { id: 'T-02', module: 'Home (/)', steps: 'เปิด / ตอนยังไม่ล็อกอิน และหลังล็อกอินที่มีพืชในสวนเกิน 2 วันไม่ได้รดน้ำ', expected: 'แสดงการ์ดอากาศวันนี้, เมนูลัด 6 ปุ่ม, และหลังล็อกอินแสดงการ์ดเตือนรดน้ำสูงสุด 3 รายการ' },
  { id: 'T-03', module: 'Auth (/auth)', steps: 'สมัครสมาชิก รหัสไม่ตรง อีเมลซ้ำ ล็อกอินผิด/ถูก และรีเฟรชหน้า', expected: 'แสดง Error ภาษาไทยทั้งหมด รีเฟรชแล้ว Session ยังอยู่ และสร้างแถว profiles อัตโนมัติ' },
  { id: 'T-04', module: 'Library (/library)', steps: 'ค้นหาชื่อ กรอง พืชสวน/พืชไร่ เปิด /library/:id และกด "เพิ่มลงสวนของฉัน"', expected: 'แสดงป้าย "รอแอดมินตรวจ" เมื่อยังไม่ verified และส่ง ?plantId= ไปหน้าฟอร์มสวน' },
  { id: 'T-05', module: 'Garden (/garden)', steps: 'เพิ่มพืชพร้อมรูป บันทึกรดน้ำ ลบกิจกรรม กดย้อนกลับตอนมีค่าค้าง กดลบพืช', expected: 'คำนวณป้ายเตือน 2 วันถูกต้อง ถามยืนยันก่อนออกหรือก่อนลบ และบันทึกรูปลง garden-photos' },
  { id: 'T-06', module: 'Weather (/weather)', steps: 'เลือกจังหวัด กด "ตำแหน่งปัจจุบัน" ทดสอบปฏิเสธ GPS และปิดอินเทอร์เน็ต', expected: 'แสดงตำบล/อำเภอ/จังหวัด/ประเทศ/พิกัด 4 ตำแหน่ง/±เมตร และ Error ภาษาไทยครบ 5 กรณี' },
  { id: 'T-07', module: 'Calculator (/calculator)', steps: 'เลือกพืชจาก crops แก้ตัวเลข กดเปลี่ยนพืช กด "คืนค่าแนะนำ" เปิดแท็บ "คำนวณน้ำ"', expected: 'เติมค่า + ป้าย "แนะนำ", ถามยืนยันก่อนเขียนทับ, คำนวณน้ำได้จริง และไม่มีคำว่าผสมสารเคมี' },
  { id: 'T-08', module: 'Ledger (/ledger)', steps: 'เพิ่มรายรับ/รายจ่าย กรอง ลบรายการ และตรวจยอดคงเหลือ', expected: 'สรุปยอดรายรับ รายจ่าย และคงเหลืออัปเดตทันที' },
  { id: 'T-09', module: 'Planner (/planner)', steps: 'สร้างแผน ปิดสวิตช์ "แสดงกำไรสุทธิ" รีเฟรชหน้า กด "คัดลอกรายงานแผน" / "พิมพ์"', expected: 'แสดง "ซ่อนกำไรสุทธิอยู่", จำค่าหลังรีเฟรช, และรายงานที่พิมพ์/คัดลอกไม่มีตัวเลขกำไรสุทธิ' },
  { id: 'T-10', module: 'Plant Doctor (/doctor)', steps: 'แนบรูป + กรอกอาการเพิ่มเติม ส่งวิเคราะห์ และดูผลเมื่อ AI ไม่พร้อม/เคสถูกแอดมินตรวจ', expected: 'ย่อ JPEG <= 1024px, แสดง Spinner, แสดงผลทันทีหรือข้อความไทยเมื่อผลว่าง และโชว์เหตุผลปฏิเสธจากแอดมิน' },
  { id: 'T-11', module: 'Chat (/chat)', steps: 'พิมพ์ถาม สังเกตสตรีมทีละส่วน กดไมค์สั่งเสียง และกด "ล้างแชต"', expected: 'คำตอบไหลเข้ามาแบบ SSE, RAG ค้นข้อมูลพืช, และล้างประวัติเก่าได้หลังยืนยัน' },
  { id: 'T-12', module: 'Settings (/settings)', steps: 'สลับโหมดสว่าง/มืด ปรับขนาดอักษร เล็ก/กลาง/ใหญ่ แก้โปรไฟล์ กดทดสอบแจ้งเตือน', expected: 'เปลี่ยนธีมและฟอนต์ทั้งแอป บันทึกโปรไฟล์และเห็นข้อความแจ้งเตือนล่าสุดในระบบ' },
  { id: 'T-13', module: 'Admin (/admin)', steps: 'ล็อกอินบัญชี user ธรรมดาเปิด /admin; จากนั้นใช้บัญชี admin กดดูรายละเอียด อนุมัติ/ปฏิเสธ', expected: 'บัญชีธรรมดาถูกส่งกลับ /; แอดมินเห็นข้อมูลครบ เทียบก่อน/หลัง บังคับเหตุผลปฏิเสธ และลง approval_logs' },
  { id: 'T-14', module: 'Docs (/docs)', steps: 'เปิดครบทั้ง 9 หมวด, กดขยายแผนภาพ UML/Flow/Wireframe และเปิดโหมดพิมพ์ PDF', expected: 'แผนภาพ SVG/Mermaid แสดงภาษาไทยชัด ครบทุกบท และพิมพ์รายงานไม่มีปุ่มเมนูแอปติดมา' },
]

export const VOICE_LEDGER_12_TESTS: ManualTestCaseDoc[] = [
  { id: 'V-01', module: 'พูดหลายรายการ', steps: 'พูด "เมื่อวานซื้อปุ๋ย 250 วันนี้ขายผักได้ 800"', expected: 'แยกได้ 2 แถว (expense 250, income 800) พร้อมยอดรวมถูกต้อง' },
  { id: 'V-02', module: 'ตัวเลขภาษาไทย', steps: 'พูด "ซื้อกล้าพันธุ์สองร้อยห้าสิบบาท ค่าแรงหนึ่งพันสอง"', expected: 'แปลงตัวเลขไทยเป็น 250 และ 1200 ถูกต้อง' },
  { id: 'V-03', module: 'ตัวเลขครึ่ง/เศษ', steps: 'พูด "ค่าน้ำครึ่งพัน"', expected: 'ตีความเป็นจำนวนเงิน 500 บาท' },
  { id: 'V-04', module: 'วันที่ภาษาพูด', steps: 'พูด "เมื่อวานซืนซื้อยาพ่น 300"', expected: 'คำนวณวันที่ย้อนหลัง 2 วันจากวันที่ Asia/Bangkok ปัจจุบัน' },
  { id: 'V-05', module: 'หมวดหมู่ไม่ตรงระบบ', steps: 'พูด "วันนี้ซื้อกาแฟให้ช่าง 120"', expected: 'จัดเข้าหมวด "อื่น ๆ" และแจ้งเตือนในรายการ unclear' },
  { id: 'V-06', module: 'ความมั่นใจต่ำ (Low Confidence)', steps: 'พูดประโยคที่กำกวมให้ confidence < 0.7', expected: 'การ์ดแถวนั้นไฮไลต์สีเหลืองเตือนให้ผู้ใช้ตรวจสอบก่อนบันทึก' },
  { id: 'V-07', module: 'แก้ไข/ลบ/เพิ่มแถว', steps: 'แก้ไขจำนวนเงิน ลบ 1 แถว กด "เพิ่มแถว" แล้วกด "ยืนยันบันทึกทั้งหมด"', expected: 'ยอดรวมอัปเดตทันที และบันทึกลง ledger_entries ด้วย source = "voice"' },
  { id: 'V-08', module: 'พูดใหม่ & ยกเลิก', steps: 'กดปุ่ม "พูดใหม่" หรือ "ยกเลิก" ในหน้าตรวจสอบ', expected: 'กลับไปแก้ไขคำพูดหรือปิด Dialog โดยไม่บันทึกลงฐานข้อมูล' },
  { id: 'V-09', module: 'เงียบไม่พูด', steps: 'กดไมค์แล้วเงียบ หรือกดส่งขณะช่องข้อความว่าง', expected: 'แสดงสถานะผิดพลาดพร้อมข้อความ "ไม่ได้ยินเสียง..."' },
  { id: 'V-10', module: 'ปฏิเสธสิทธิ์ไมค์', steps: 'บล็อกสิทธิ์ไมค์ในเบราว์เซอร์แล้วกดปุ่มไมค์', expected: 'แสดงข้อความ "ไม่ได้อนุญาตไมค์..." และยังพิมพ์ข้อความในช่องแก้ไขส่งได้' },
  { id: 'V-11', module: 'เบราว์เซอร์ไม่รองรับ', steps: 'เปิดบนเบราว์เซอร์ที่ไม่รองรับ Web Speech API (เช่น Firefox)', expected: 'สลับใช้ MediaRecorder อัดเสียงชั่วคราวส่ง AI หรือช่องพิมพ์ข้อความแทน' },
  { id: 'V-12', module: 'ข้อความยาวเกิน / เน็ตหลุด', steps: 'พิมพ์เกิน 1,000 ตัวอักษร หรือปิดเน็ตแล้วกดส่ง', expected: 'Server/UI แจ้งข้อความเตือนความยาวเกินหรือปัญหาเครือข่ายภาษาไทยชัดเจน' },
]

export const CHANGELOG_ITEMS = [
  '1. สร้างคอมโพเนนต์ BackButton มาตรฐานในทุกหน้าย่อย (>= 44px, คีย์บอร์ด, ถอยขั้น Modal/ฟอร์ม, ยืนยันก่อนออกเมื่อมีค่าค้าง)',
  '2. อัปเกรดพยากรณ์อากาศ (/weather) รองรับ GPS + Reverse Geocoding ภาษาไทย (OSM Nominatim + แคช + Rate limit 1/วิ + Error 5 กรณี)',
  '3. สร้างตาราง crops (22 ชนิด) และ CropPicker ใน /calculator พร้อมป้าย "แนะนำ", "คืนค่าแนะนำ", และถามยืนยันก่อนเขียนทับ',
  '4. ปรับแท็บผสมสารเคมีเดิมเป็น "คำนวณน้ำ" (calculateWaterUsage) และลบส่วนผสมสารเคมีออกจาก UI ทั้งหมด',
  '5. เพิ่มสวิตช์ "แสดงกำไรสุทธิ" ใน /planner พร้อมจำค่าและกันการพิมพ์/คัดลอกตัวเลขกำไรเมื่อปิดสวิตช์',
  '6. เพิ่มฟีเจอร์ "ปุ่มพูดในบัญชีครัวเรือน" (VoiceEntryDialog + EF parse-ledger JWT/Rate limit + VoiceReviewTable ตรวจสอบก่อนบันทึก)',
  '7. ยกระดับระบบอนุมัติแอดมิน (/admin): approval_logs, RPC Transaction เดียว, Modal ดูรายละเอียดครบ/ก่อน-หลัง/ประวัติ, บังคับเหตุผลปฏิเสธ',
  '8. อัปเกรดประสิทธิภาพแชตและหมอพืช AI: thinkingConfig ต่ำสุด, Chat SSE Streaming + ประวัติ 8 ข้อความ + ล้างแชต, Diagnose Textarea อาการ + ย่อ JPEG 1024px',
  '9. เปิดใช้งานหน้าแรกจริง (HomePage.tsx) บน Route / และอัปเกรดหน้าเอกสาร (/docs) เป็นศูนย์เอกสารรายงานครบ 9 หมวดพร้อมโหมดพิมพ์ PDF',
  '10. อัปเกรดตาม Technical Review (012): Private Storage Signed URLs, REVOKE/GRANT RPC, Band Resolution Metadata (NDVI 10m / NDMI B11 20m resampled), Context-aware Plot Baseline + Multi-pass Check, Field Observation QC, Admin Quality Analytics, และชุดทดสอบอัตโนมัติ node --test',
]

export const GLOSSARY_AND_FAQ = {
  glossary: [
    { term: 'PWA (Progressive Web App)', meaning: 'เว็บแอปที่ติดตั้งลงหน้าจอมือถือผ่านเบราว์เซอร์ได้ และมี Service Worker ช่วยแคชข้อมูล' },
    { term: 'RLS (Row Level Security)', meaning: 'นโยบายความปลอดภัยระดับแถวใน PostgreSQL/Supabase เพื่อป้องกันการเข้าถึงข้อมูลข้ามบัญชีผู้ใช้' },
    { term: 'Edge Function (Deno)', meaning: 'ฟังก์ชันฝั่งเซิร์ฟเวอร์ของ Supabase ใช้ซ่อน GEMINI_API_KEY, ตรวจ JWT, และจำกัด Rate Limit' },
    { term: 'RAG (Retrieval-Augmented Generation)', meaning: 'เทคนิคค้นข้อมูลจริงจากตาราง plants แนบส่งให้ AI ตอบคำถามให้แม่นยำตรงฐานข้อมูลของสวน' },
    { term: 'Reverse Geocoding', meaning: 'การแปลงค่าพิกัดละติจูด/ลองจิจูด เป็นชื่อตำบล อำเภอ จังหวัด และประเทศภาษาไทยผ่าน OSM Nominatim' },
    { term: 'Audit Log (approval_logs)', meaning: 'บันทึกประวัติการอนุมัติ/ปฏิเสธย้อนหลังของแอดมินทุกครั้งเพื่อความโปร่งใสและตรวจสอบได้' },
  ],
  faq: [
    { q: 'ทำไมบางครั้งมุมบนซ้ายขึ้นป้าย "โหมดสาธิต"?', a: 'ระบบไม่พบค่า VITE_SUPABASE_URL หรือ VITE_SUPABASE_ANON_KEY ในไฟล์ .env ให้คัดลอก .env.example เป็น .env และใส่ค่าจาก Supabase Project Settings' },
    { q: 'ทำไมปุ่มไมค์พูด หรือปุ่มตำแหน่งปัจจุบัน บนมือถือไม่ทำงาน?', a: 'เบราว์เซอร์บนมือถือบังคับต้องเปิดผ่าน HTTPS (เช่น บน Vercel) หรือ http://localhost เท่านั้น การเข้าผ่าน IP วง LAN แบบ HTTP จะถูกบล็อกสิทธิ์ไมโครโฟนและ GPS' },
    { q: 'หากขึ้น "ระบบ AI ยังไม่พร้อมใช้งาน" ต้องเช็กจุดไหน?', a: 'ตรวจ 3 อย่าง: (1) ตั้ง GEMINI_API_KEY ด้วย npx supabase secrets set แล้ว (2) Deploy ครบทั้ง chat, diagnose, parse-ledger แล้ว (3) ตรวจ Edge Function Logs ว่าติด Rate limit ของ Google หรือไม่' },
    { q: 'ตั้งสิทธิ์แอดมินเพื่อเข้าหน้า /admin ได้อย่างไร?', a: 'สมัครสมาชิกผ่าน /auth ก่อน แล้วรันคำสั่ง SQL update profiles set role = \'admin\' ใน Supabase SQL Editor สำหรับอีเมลนั้น' },
  ],
}

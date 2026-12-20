# 10. มาตรการความปลอดภัย (Security)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [10.1 การจัดการ API Keys และ Secrets](#101-การจัดการ-api-keys-และ-secrets)
- [10.2 Row Level Security (RLS) และสิทธิ์ฝั่งเซิร์ฟเวอร์](#102-row-level-security-rls-และสิทธิ์ฝั่งเซิร์ฟเวอร์)
- [10.3 ความปลอดภัยของ Edge Functions และข้อมูลเสียง/รูปภาพ](#103-ความปลอดภัยของ-edge-functions-และข้อมูลเสียงรูปภาพ)
- [10.4 ข้อควรระวังในการดูแลระบบ](#104-ข้อควรระวังในการดูแลระบบ)

---

## 10.1 การจัดการ API Keys และ Secrets
- **ฝั่ง Frontend (`.env`)**: ใช้เฉพาะ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` (Public key ที่ปลอดภัยเมื่อเปิด RLS) และกัน `.env` / `.env.*` ไว้ใน `.gitignore`
- **ฝั่ง Backend (Supabase Secrets)**: `GEMINI_API_KEY` เก็บใน Supabase Secrets เท่านั้น **ห้ามใส่ในโค้ด React หรือเอกสารใด ๆ และห้ามพิมพ์ลง `console.log`/`console.error`**

---

## 10.2 Row Level Security (RLS) และสิทธิ์ฝั่งเซิร์ฟเวอร์
- **ทุกตารางในระบบ (22 ตาราง)** เปิด `enable row level security` ทั้งหมด
- ข้อมูลส่วนตัว (`gardens`, `garden_logs`, `diagnosis_cases`, `ledger_entries`, `farm_plans`, `chat_messages`, `mock_notifications`) จำกัดให้เข้าถึงได้เฉพาะ `user_id = auth.uid()` หรือ `is_admin()`
- ระบบอนุมัติแอดมิน (`006_admin_approvals.sql`):
  - ป้องกันทั้งฝั่ง UI (`RequireAdmin`) และฝั่งเซิร์ฟเวอร์ใน `get_admin_approval_queue()`, `get_admin_approval_logs()`, `process_approval()` ด้วย `if not public.is_admin() then raise exception 'FORBIDDEN'`
  - ตาราง `approval_logs` เปิดให้อ่านและเพิ่มได้เฉพาะ `is_admin()`
  - ฟังก์ชัน `handle_new_user()` และ `is_admin()` กำหนด `set search_path = public` ชัดเจน (`002`)

---

## 10.3 ความปลอดภัยของ Edge Functions และข้อมูลเสียง/รูปภาพ
- `parse-ledger`: ตรวจสอบ JWT ผ่าน `auth.getUser()`, จำกัดความยาวข้อความ `<= 1,000` ตัวอักษร, เสียงชั่วคราว `<= 2 MB`, Rate limit `10` ครั้ง/นาทีต่อผู้ใช้ และ**ไม่บันทึกไฟล์เสียงลง Storage ถาวร**
- Storage (`garden-photos`, `case-photos`): จำกัดการอัปโหลดและลบให้ทำได้เฉพาะเจ้าของโฟลเดอร์ `(storage.foldername(name))[1] = auth.uid()::text`
- รูปภาพที่ส่งให้ Gemini ถูกย่อขนาดฝั่งเบราว์เซอร์ (`<= 1024px` JPEG ในหมอพืช, `<= 1280px` ในสวน) เพื่อลดการส่งข้อมูลเกินจำเป็น

---

## 10.4 ข้อควรระวังในการดูแลระบบ
- **สิทธิ์ไมโครโฟนบนมือถือ**: เบราว์เซอร์บังคับต้องใช้งานผ่าน `HTTPS` เท่านั้น (ยกเว้น `localhost` ตอนพัฒนา)
- **คิวรีข้อมูลผู้ใช้**: ห้ามเปิดเผย Token หรือข้อมูลส่วนตัวที่ไม่จำเป็นใน RPC ของแอดมิน (ส่งเฉพาะชื่อ, อีเมล, วันที่สมัคร)
- **คำเตือนทางการเกษตร**: หน้า `PlantDoctorPage` แสดงคำเตือนเสมอว่า AI เป็นคำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโดยผู้เชี่ยวชาญ และเตือนเรื่องความปลอดภัยเมื่อใช้สารเคมี

อัปเดตล่าสุด: 2026-12-20

# HANDOFF — Smart Farm Assistant (ผู้ช่วยประจำสวน)

## 1) สถานะโมดูลทั้งหมด

### โมดูลก่อนหน้า
- **`bootstrap`**: เสร็จแล้ว (โครง Vite + React + TypeScript + Tailwind + PWA + Layout + Routing)
- **`auth`**: เสร็จแล้ว (รัน SQL และทดสอบสมัครสมาชิกกับ Supabase Auth จริงแล้ว)
- **`library`**: เสร็จแล้ว (รัน `plants.sql` แล้ว พร้อมใช้งานร่วมกับหน้ารายการ/รายละเอียด)
- **`garden`**: เสร็จแล้ว (รัน `003_garden.sql` แล้ว; รอตรวจ/ทดสอบบนเบราว์เซอร์ร่วมกับ bucket `garden-photos`)

### โมดูลที่ทำในโหมด Turbo Mode (ครบทั้ง 9 โมดูล ไม่มีโมดูลค้างกลางทาง)
1. **`weather`**: เสร็จแล้ว (`/weather` — Open-Meteo ฟรี 7 วัน + GPS + คำแนะนำดูแลสวน)
2. **`calculator`**: เสร็จแล้ว (`/calculator` — คำนวณจำนวนต้น, ปริมาณปุ๋ย, ผสมสาร/น้ำ)
3. **`ledger`**: เสร็จแล้ว (`/ledger` — บัญชีรายรับ-รายจ่ายในตาราง `ledger_entries`)
4. **`planner`**: เสร็จแล้ว (`/planner` — วางแผนทำไร่ในตาราง `farm_plans`)
5. **`plantdoctor`**: เสร็จแล้ว (`/doctor` — ย่อรูป `<= 1280px`, อัปโหลด `case-photos`, Edge Function `diagnose` + fallback `"ระบบ AI ยังไม่พร้อมใช้งาน"`)
6. **`chat`**: เสร็จแล้ว (`/chat` — แชต RAG + Web Speech API `th-TH`, Edge Function `chat` + fallback `"ระบบ AI ยังไม่พร้อมใช้งาน"`)
7. **`settings`**: เสร็จแล้ว (`/settings` — ธีมมืด/สว่าง, `--font-scale`, แก้ไข `profiles`, แจ้งเตือนจำลอง LINE/SMS)
8. **`admin`**: เสร็จแล้ว (`/admin` — CRUD `plants`, อนุมัติ `varieties.verified`, `diseases` แบบ Realtime ครอบด้วย `RequireAdmin`)
9. **`docs`**: เสร็จแล้ว (`/docs` — แผนภาพ Mermaid, Wireframe, Use Case, รายงานประสิทธิภาพ)

---

## 2) ไฟล์ SQL

| ลำดับ | ไฟล์ | สถานะใน Supabase |
|---|---|---|
| 1 | `supabase/migrations/001_init.sql` | รันใน Supabase แล้ว |
| 2 | `supabase/migrations/002_fix_auth_trigger_search_path.sql` | รันใน Supabase แล้ว |
| 3 | `supabase/migrations/003_garden.sql` | รันใน Supabase แล้ว |
| 4 | `supabase/seed/plants.sql` | รันใน Supabase แล้ว |
| 5 | `supabase/migrations/004_storage_case_photos.sql` | **ยังไม่ได้รัน** |

**ลำดับที่ต้องรันต่อ:**
1. เปิด Supabase Dashboard > **SQL Editor** > **New query** > วางโค้ดจาก `supabase/migrations/004_storage_case_photos.sql` แล้วกด **Run**

---

## 3) สิ่งที่ผมต้องทำเอง

### Storage Bucket ที่ต้องมี
- ไปที่ **Storage** ใน Supabase Dashboard ตรวจ/สร้าง 2 buckets และติ๊กเปิด **Public bucket** ทั้งคู่:
  1. `garden-photos`
  2. `case-photos`

### Key / Secret ที่ต้องตั้ง (เฉพาะชื่อตัวแปร)
- ฝั่งเบราว์เซอร์ (`.env` และ Environment Variables บน Vercel, ดูแม่แบบใน `.env.example`):
  - `VITE_SUPABASE_URL` (ใส่เฉพาะ Project URL เช่น `https://<project-ref>.supabase.co` ห้ามมี `/rest/v1/` ต่อท้าย)
  - `VITE_SUPABASE_ANON_KEY`
- ฝั่งเซิร์ฟเวอร์ (Supabase Edge Function Secret, ขอคีย์ฟรีจาก https://aistudio.google.com):
  - `GEMINI_API_KEY`

### การ Deploy Edge Function (สำหรับ `plantdoctor` และ `chat`)
เปิด Terminal ในโฟลเดอร์โปรเจกต์ แล้วรันตามลำดับ:
1. ล็อกอิน Supabase CLI: `npx supabase login`
2. เชื่อมโปรเจกต์ (ดูรหัส `<project-ref>` จาก URL ของ Supabase Dashboard): `npx supabase link --project-ref <project-ref>`
3. ตั้งค่า secret: `npx supabase secrets set GEMINI_API_KEY=<ใส่คีย์ของคุณ>`
4. Deploy ฟังก์ชันหมอพืช: `npx supabase functions deploy diagnose`
5. Deploy ฟังก์ชันแชต: `npx supabase functions deploy chat`

### ตั้งแอดมินคนแรกใน `profiles`
1. สมัครสมาชิกผ่านหน้า `/auth` บนเว็บให้เรียบร้อยก่อน
2. ไปที่ Supabase Dashboard > **SQL Editor** แล้วรัน:
   ```sql
   update profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'อีเมลของคุณ');
   ```

---

## 4) งานค้างและข้อสังเกต
- **ตัวเตือนรดน้ำใน `garden`**: ใช้ค่าเริ่มต้น **2 วัน** เพราะตาราง `plants` ยังไม่มีคอลัมน์ตัวเลขความถี่รดน้ำ (ควรเพิ่มคอลัมน์ความถี่ใน `plants` ภายหลังหากต้องการกำหนดแยกตามชนิดพืช)
- **ขนาด Bundle**: Vite แจ้งเตือน chunk หลัก (`index-*.js`) และ `mermaid`/`elk` มีขนาดใหญ่กว่า 500 kB (ไม่ทำให้ build พัง แนะนำทำ route code-splitting เพิ่มภายหลัง)
- **งานรอบถัดไปที่ตั้งใจเลื่อนไว้**: ตกแต่ง UI เพิ่มเติม, เปลี่ยน `Mascot` placeholder เป็นมาสคอตจริง, หน้าแรก (`/`) ยังเป็น placeholder, และ LINE/SMS เป็นโหมดสาธิต
- **หน้า `library` กับ `plants.sql`**: พืชตัวอย่างตั้ง `verified = false` จึงขึ้นป้าย `"รอแอดมินตรวจ"` จนกว่าจะกดอนุมัติใน `/admin`

---

## 5) งานถัดไป (สำหรับบัญชีใหม่)
1. รัน `supabase/migrations/004_storage_case_photos.sql` + ตรวจ Storage buckets (`garden-photos`, `case-photos`) + ตั้ง `role = 'admin'` ใน `profiles` + deploy Edge Functions (`diagnose`, `chat`)
2. ทดสอบใช้งานทุกหน้า (`npm run dev` ที่ `375px` ทั้งโหมดสว่าง/มืด) และทำรอบปรับโฉม UI + หน้าแรก (`/`) + Mascot จริง
3. **คำสั่งเริ่มต้นสำหรับบัญชีใหม่:**
   > อ่าน `HANDOFF.md`, `AGENTS.md`, `docs/DECISIONS.md` และ `docs/02-data-model.md` ก่อน จากนั้นช่วยตรวจสอบ/ทดสอบหน้าเว็บหรือเริ่มทำหน้าแรก (Home) และปรับโฉม UI

---

## 6) ผลตรวจล่าสุด
- `npx tsc --noEmit`: **ผ่าน** (exit code 0, ไม่มี TypeScript error)
- `npm run build`: **ผ่าน** (`tsc -b && vite build` สำเร็จ สร้างไฟล์ใน `dist/` รวมถึง `dist/sw.js` และ `dist/manifest.webmanifest` เรียบร้อย)

# รายงานการสำรวจฐานข้อมูล, PostGIS, Storage และ Edge Functions (DATABASE AUDIT)

> **อ้างอิงหลัก:** `supabase/migrations/001_init.sql` ถึง `006_admin_approvals.sql`, `supabase/seed/plants.sql`, `src/types/db.ts`, `supabase/functions/*`, และผลตรวจสอบ Supabase CLI กับโปรเจกต์ `smart-assist` (`kmbhvostubffvuoxegwj`)  
> **สถานะเอกสาร:** Phase 0 — System Audit (สำรวจตามสคีมาและโค้ดจริง ไม่แก้ไขฐานข้อมูล)

---

## 1. สถานะ Migrations และการซิงค์กับ Supabase Remote

พบไฟล์ SQL Migration ใน `supabase/migrations/` ทั้งหมด 6 ไฟล์ และไฟล์ Seed 1 ไฟล์:

| ไฟล์ | วัตถุประสงค์หลัก | สถานะใน `supabase migration list --linked` |
| :--- | :--- | :--- |
| `001_init.sql` | เปิด `pgcrypto`, สร้าง 20 ตารางหลัก, `is_admin()`, trigger `handle_new_user`, RLS policies | `remote=""` (รันผ่าน SQL Editor ด้วยมือ ยังไม่ tracked) |
| `002_fix_auth_trigger_search_path.sql` | แก้ `search_path` ของ trigger `handle_new_user` ให้สมัครสมาชิกได้เสถียร | `remote=""` |
| `003_garden.sql` | เพิ่มนโยบาย/โครงสร้างสำหรับโมดูลสวน (`gardens` / `garden_logs`) และ bucket `garden-photos` | `remote=""` |
| `004_storage_case_photos.sql` | สร้างและตั้งนโยบาย Storage สำหรับ bucket `case-photos` | `remote=""` |
| `005_crops_calculator.sql` | สร้างตาราง `crops` และข้อมูลพืชตัวอย่างสำหรับเครื่องคำนวณ (ทุกคนอ่านได้, admin แก้ได้) | `remote=""` |
| `006_admin_approvals.sql` | เพิ่มระบบคิวอนุมัติ (`approval_status`, `rejection_reason`, ฯลฯ), ตาราง `approval_logs` และ 3 RPCs | `remote=""` |
| `supabase/seed/plants.sql` | ข้อมูลตัวอย่างพืช 10 ชนิด + สายพันธุ์ + โรค (`verified = false`) | Seed script (รันด้วยมือ) |

**ข้อสังเกตสำคัญ:** คอลัมน์ `remote=""` บนทุกไฟล์หมายความว่าตารางถูกนำไปสร้างบน Supabase Remote ด้วยการ Copy-Paste ใน SQL Editor หากเปลี่ยนมาใช้ `supabase db push` ในอนาคตจะต้อง sync ประวัติด้วย `supabase migration repair` ก่อน ไม่เช่นนั้น CLI จะพยายามรัน `001`–`006` ซ้ำ

---

## 2. รายการตารางฐานข้อมูลทั้งหมด (22 ตาราง) และสถานะการใช้งานจริง

จากการสแกนการเรียก `.from('<table>')` และ `.rpc(...)` ทั่วทั้ง `src/` และ `supabase/functions/`:

| # | ตาราง | ที่มา | จำนวน Client Query (`.from`) | สถานะการใช้งานจริง | ความปลอดภัย (RLS) และข้อสังเกต |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `profiles` | `001` | 3 | **Active** (`user`/`admin`, `display_name`, `province`) | มี trigger `handle_new_user` สร้างอัตโนมัติ |
| 2 | `plants` | `001` | 7 | **Active** (คลังพืช + Admin + หมอพืช + Realtime) | ขาดข้อมูลเฉพาะทางด้านดัชนีดาวเทียม/ยางพาราภาคใต้ |
| 3 | `varieties` | `001`+`006` | 3 | **Active** (คลังพืช + Admin Approval + Realtime) | มี `trees_per_rai`, `price_per_tree`, `approval_status` |
| 4 | `growth_stages` | `001` | 0 (nested) | **Active (Nested)** โหลดผ่าน `varieties` ใน `library/api.ts:80` และแสดงใน `VarietyInfoCard.tsx` | ยังไม่รองรับช่วง Phenology สำหรับตีความดาวเทียม (เช่น ผลัดใบ) |
| 5 | `growth_metrics` | `001` | 0 (nested) | **Fetched Only (Unused UI)** โหลดใน `library/api.ts:80` แต่ไม่แสดงผลในหน้าเว็บ | เอกสารเก่าอ้างว่าแสดงกราฟแล้ว แต่โค้ดจริงยังไม่แสดง |
| 6 | `gardens` | `001`+`003` | 5 | **Active** (หัวใจในการต่อยอด GIS) | **ช่องว่างหลัก:** Schema มี `lat`, `lon`, `area_rai`, `variety_id` แต่ `SaveGardenInput` ใน `garden/types.ts` และ `garden/api.ts` **ไม่รับ/ไม่บันทึกค่าเหล่านั้น** และไม่มีคอลัมน์ขอบเขต Polygon |
| 7 | `garden_logs` | `001`+`003` | 2 | **Active** (รดน้ำ, ใส่ปุ๋ย, พ่นยา, บันทึก) | มี `water`/`fertilize`/`medicine`/`note` เหมาะต่อยอดเป็น Field Observation สำหรับ GeoAI |
| 8 | `reminders` | `001` | 0 | **Unused Schema** | เปิด RLS ไว้แล้ว แต่ไม่มีโค้ดฝั่งหน้าเว็บใช้งาน |
| 9 | `diseases` | `001`+`006` | 3 | **Active** (คลังโรค + Admin Approval + Realtime) | เหมาะเก็บโรคพืชทั่วไป ยังไม่มีโรคทางใบ/รากที่สัมพันธ์กับ Anomaly ดาวเทียม |
| 10 | `plant_diseases` | `001` | 0 | **Unused Schema** | ตารางเชื่อมพืช-โรค ไม่มี query จากหน้าเว็บ |
| 11 | `diagnosis_cases` | `001`+`006` | 2 | **Active (`plantdoctor`)** + ผูกอยู่ใน `006_admin_approvals.sql` | **จุดเสี่ยงเมื่อถอดหมอพืช:** `get_admin_approval_queue()`, `process_approval()` และ `useAdmin.ts` ผูกกับตารางนี้ |
| 12 | `treatments` | `001` | 0 | **Unused Schema** | ตารางวิธีรักษา ไม่มีการใช้งานในโค้ดจริง |
| 13 | `case_followups` | `001` | 0 | **Unused Schema** | มี RLS ตรวจผ่าน `diagnosis_cases` แต่ไม่มีหน้าจอใช้งาน |
| 14 | `kb_approved` | `001`+`006` | 0 | **Write-only Server-side** เขียนใน `process_approval()` (`006_admin_approvals.sql:270-275`) | Frontend ไม่เคย query มาแสดงผลหรือทำ RAG เลย |
| 15 | `ledger_entries` | `001` | 3 | **Active** (`ledger` + voice entry, รองรับ `garden_id`) | RLS เจ้าของข้อมูล; เป็นเครื่องมือรอง |
| 16 | `farm_plans` | `001` | 3 | **Active** (`planner`, คำนวณต้นทุน-รายได้-กำไรสุทธิ) | เชื่อม `variety_id`; เป็นเครื่องมือรอง |
| 17 | `chat_messages` | `001` | 4 | **Active** (`chat` AI) | ยังไม่ผูกกับ `garden_id` หรือข้อมูลดาวเทียม/GeoAI |
| 18 | `popular_questions` | `001` | 0 | **Unused Schema** | `ChatPage.tsx:22` ใช้ `QUICK_QUESTIONS` แบบ hardcode แทน |
| 19 | `mock_notifications` | `001` | 2 | **Active** (`settings` mock notification log) | เป็นแจ้งเตือนจำลอง ไม่ใช่ระบบ Alert จากดาวเทียม |
| 20 | `usage_stats` | `001` | 0 | **Unused & Vulnerable** มีนโยบาย `insert with check (true)` เปิดกว้าง | **จุดเสี่ยงสำคัญ:** ใครก็ส่ง insert ปลอมได้, ไม่มีการเก็บข้อมูลจริง, ขาด index และโครงสร้าง event/session |
| 21 | `crops` | `005` | 1 | **Active** (`calculator` เลือกพืชพร้อมค่าแนะนำ) | แยกจาก `plants` (ตาราง `plants`/`varieties` ใช้ใน library/garden/planner ส่วน `crops` ใช้ใน calculator) |
| 22 | `approval_logs` | `006` | 0 (via RPC) | **Active (via RPC)** อ่านผ่าน `get_admin_approval_logs` และเขียนใน `process_approval()` | เก็บประวัติการตรวจ (`approved`/`rejected`, `reason`, `admin_id`, `created_at`) |

---

## 3. การตรวจสอบ PostGIS และความพร้อมด้าน Spatial Data

| ประเด็นตรวจสอบ | ผลจากโค้ดและ Migration จริง | นัยสำคัญต่อ Platform ใหม่ |
| :--- | :--- | :--- |
| **Extension ที่เปิดใช้งาน** | `001_init.sql` เปิดเฉพาะ `pgcrypto` ยังไม่มี `postgis` | Supabase Free Plan **รองรับ `CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;`** แต่ต้องเปิดใช้งานผ่าน SQL Migration ใหม่ |
| **การจัดเก็บพิกัด & ขอบเขตแปลง** | ตาราง `gardens` มีเพียง `lat`, `lon`, `area_rai` ชนิดตัวเลขพื้นฐาน ไม่มีคอลัมน์ `geometry`/`geography` หรือ GeoJSON และโค้ด Frontend (`garden/api.ts`) ยังไม่ส่งค่า `lat`, `lon`, `area_rai` | ต้องเพิ่มโครงสร้าง Spatial (`geometry(Polygon, 4326)` / GeoJSON, `centroid`, GIST Index, `ST_Area` คำนวณไร่: `1 ไร่ = 1,600 ตร.ม.`) โดยรักษาข้อมูล `gardens` เดิมไว้ด้วย |
| **ความสอดคล้องของตารางพืช (`plants` vs `crops`)** | มี 2 ชุดข้อมูลพืชแยกกัน (`plants`+`varieties` กับ `crops` ของ `calculator`) | ในระยะพัฒนาควรเชื่อมโยงหรือ map พืชนำร่อง (`ยางพารา`) ให้สอดคล้องกันทั้งระบบ |

---

## 4. Database RPCs, Triggers และ Realtime

- **Triggers & Helpers:**
  - `handle_new_user()` + `002_fix_auth_trigger_search_path.sql` — สร้าง row ใน `profiles` อัตโนมัติเมื่อผู้ใช้สมัครใหม่
  - `is_admin()` — ฟังก์ชันตรวจสอบสิทธิ์ `role = 'admin'` ในระดับ RLS และ RPC
- **RPC Functions (`006_admin_approvals.sql`):**
  - `get_admin_approval_queue()` — ดึงรายการรอตรวจจาก `varieties`, `diseases`, `diagnosis_cases` (ตรวจสิทธิ์ admin ฝั่งเซิร์ฟเวอร์)
  - `get_admin_approval_logs(p_item_type, p_item_id)` — ดึงประวัติการตรวจของรายการนั้น
  - `process_approval(p_item_type, p_item_id, p_action, p_reason)` — อัปเดตสถานะในตารางต้นทาง, เขียน `approval_logs`, และเขียน `kb_approved` แบบ transaction เดียว
- **Supabase Realtime Channels (`src/`):**
  - `library-realtime` (`usePlants.ts:16`): subscribe `plants`, `varieties`
  - `admin-realtime` (`useAdmin.ts:26`): subscribe `plants`, `varieties`, `diseases`, `diagnosis_cases`

---

## 5. Storage Buckets และความปลอดภัยของ Edge Functions

### 5.1 Storage Buckets (ตรวจจาก Supabase Remote CLI)
พบ 3 buckets ในโปรเจกต์ `smart-assist`:
1. `garden-photos/` — รูปถ่ายจากโมดูลสวน (`003_garden.sql`)
2. `case-photos/` — รูปถ่ายอาการโรคพืชของ `plantdoctor` (`004_storage_case_photos.sql`)
3. `ase-photos/` — **Bucket ตกหล่น (Typo)** คาดว่าเกิดจากการสร้างพลาดขณะตั้งค่า `case-photos` ในช่วงก่อนหน้า

> **ข้อสังเกตด้าน Privacy:** `garden-photos` และ `case-photos` ตั้งเป็น bucket ที่เปิดอ่านสาธารณะ (Public URL) สำหรับข้อมูลภาพถ่ายและภาพ Raster ดาวเทียม/ขอบเขตแปลงในอนาคต หากมีความอ่อนไหวด้านพิกัดแปลงเกษตรกร ควรพิจารณาเปลี่ยนเป็น Private Bucket + Signed URL หรือแยกสิทธิ์ตาม `user_id`

### 5.2 Edge Functions (`supabase/functions/`)

| Function | เวอร์ชัน Remote | Gateway `verify_jwt` | การตรวจสิทธิ์ในโค้ด (`auth.getUser()`) | Rate Limit | API Key / Secrets |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `chat` | v12 (`ACTIVE`) | `true` | **ไม่มี** (พึ่งเฉพาะ Gateway JWT ซึ่ง anon key ก็ผ่านได้) | **ไม่มี** | อ่าน `GEMINI_API_KEY` |
| `diagnose` | v13 (`ACTIVE`) | `true` | **ไม่มี** | **ไม่มี** | อ่าน `GEMINI_API_KEY` |
| `parse-ledger` | v1 (`ACTIVE`) | `true` | **มี** (ตรวจ token ผ่าน `auth.getUser()`) | **มี** (10 req/min) | อ่าน `GEMINI_API_KEY` |

**สรุปความเสี่ยงฝั่ง Backend:** `chat` และ `diagnose` ยังขาดการตรวจสอบตัวตนผู้ใช้จริง (`auth.getUser()`) และ rate limiting ในโค้ด Deno รวมถึงยังต้องเพิ่มการควบคุมงบประมาณ/Logging ก่อนนำไปใช้กับข้อมูลดาวเทียมและ GeoAI ในอนาคต

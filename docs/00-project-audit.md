# รายงานการสำรวจโปรเจกต์ Smart Farm Assistant (Project Audit)

วันที่สำรวจ: 2026-12-20

---

## 1. เทคโนโลยีและเวอร์ชัน (จาก `package.json`)
- **Framework / Build**: React `^19.3.1`, React DOM `^19.3.1`, Vite `^8.4.3`, TypeScript `~7.0.2` (`strict: true`), `@vitejs/plugin-react` `^6.3.1`
- **Router**: `react-router-dom` `^7.18.8`
- **State / Data Fetching**: `@tanstack/react-query` `^5.108.7`, `@supabase/supabase-js` `^2.120.1`
- **UI & Visualization**: `lucide-react` `^1.93.0`, `recharts` `^3.11.3`, `mermaid` `^12.4.1`
- **Styling & PWA**: Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `vite-plugin-pwa` `^2.0.0` (รองรับ `.dark` และ `--font-scale`)
- **Linter**: `oxlint` `^1.97.0`

---

## 2. ตาราง Routes ทุกหน้า (จาก `src/App.tsx`)

| Path | Component / ไฟล์ | หน้าที่ | สิทธิ์การเข้าถึง |
|---|---|---|---|
| `/` | `HomePlaceholder` (`src/App.tsx`) | หน้าแรก (ยังเป็น placeholder `"กำลังพัฒนา"`) | ทั่วไป |
| `/library` | `LibraryPage` (`src/features/library/components/LibraryPage.tsx`) | คลังความรู้พืช ค้นหา และกรองหมวด | ทั่วไป |
| `/library/:id` | `PlantDetailPage` (`src/features/library/components/PlantDetailPage.tsx`) | รายละเอียดพืช สายพันธุ์ และปุ่มเพิ่มลงสวน | ทั่วไป |
| `/doctor` | `PlantDoctorPage` (`src/features/plantdoctor/components/PlantDoctorPage.tsx`) | หมอพืช AI วิเคราะห์รูปภาพและประวัติเคส | ล็อกอิน (`RequireAuth`) |
| `/chat` | `ChatPage` (`src/features/chat/components/ChatPage.tsx`) | แชตผู้ช่วยสวน (RAG + Streaming + เสียง) | ล็อกอิน (`RequireAuth`) |
| `/more` | `MorePage` (`src/components/ui/MorePage.tsx`) | เมนูรวมฟีเจอร์ย่อยทั้งหมด | ทั่วไป |
| `/garden` | `GardenListPage` (`src/features/garden/components/GardenListPage.tsx`) | รายการพืชในสวนของฉัน + ป้ายเตือนรดน้ำ | ล็อกอิน (`RequireAuth`) |
| `/garden/new` | `GardenFormPage` (`src/features/garden/components/GardenFormPage.tsx`) | ฟอร์มเพิ่มพืชลงสวน | ล็อกอิน (`RequireAuth`) |
| `/garden/:id` | `GardenDetailPage` (`src/features/garden/components/GardenDetailPage.tsx`) | รายละเอียดพืชในสวน + บันทึก/ลบกิจกรรม | ล็อกอิน (`RequireAuth`) |
| `/garden/:id/edit` | `GardenFormPage` (`src/features/garden/components/GardenFormPage.tsx`) | ฟอร์มแก้ไขข้อมูลพืชในสวน | ล็อกอิน (`RequireAuth`) |
| `/weather` | `WeatherPage` (`src/features/weather/components/WeatherPage.tsx`) | พยากรณ์อากาศ 7 วัน (Open-Meteo) + คำแนะนำ | ทั่วไป |
| `/calculator` | `CalculatorPage` (`src/features/calculator/components/CalculatorPage.tsx`) | เครื่องคำนวณต้นพันธุ์ ปุ๋ย และผสมสาร | ทั่วไป |
| `/ledger` | `LedgerPage` (`src/features/ledger/components/LedgerPage.tsx`) | บัญชีครัวเรือน/สวน (รายรับ-รายจ่าย) | ล็อกอิน (`RequireAuth`) |
| `/planner` | `PlannerPage` (`src/features/planner/components/PlannerPage.tsx`) | วางแผนทำไร่ คำนวณต้นทุน-กำไรสุทธิ | ล็อกอิน (`RequireAuth`) |
| `/settings` | `SettingsPage` (`src/features/settings/components/SettingsPage.tsx`) | ตั้งค่าธีม ขนาดอักษร โปรไฟล์ แจ้งเตือนจำลอง | ทั่วไป (แก้โปรไฟล์เมื่อล็อกอิน) |
| `/auth` | `AuthPage` (`src/features/auth/components/AuthPage.tsx`) | เข้าสู่ระบบ / สมัครสมาชิก / โปรไฟล์ | ทั่วไป |
| `/admin` | `AdminPage` (`src/features/admin/components/AdminPage.tsx`) | จัดการพืช สายพันธุ์ (`verified`) และโรคพืช | Admin (`RequireAdmin`) |
| `/docs` | `DocsPage` (`src/features/docs/components/DocsPage.tsx`) | ศูนย์เอกสารระบบ (Mermaid, Wireframe, Use Case) | ทั่วไป |

---

## 3. ตารางฐานข้อมูล Supabase (จาก `001_init.sql` และ `003_garden.sql`)

ทุกตารางเปิดใช้ **Row Level Security (RLS)** แล้ว:

| ตาราง | คอลัมน์หลักและความสัมพันธ์ | นโยบาย RLS |
|---|---|---|
| `profiles` | `id` (PK -> `auth.users`), `full_name`, `phone`, `address`, `role` (`user`/`admin`), `notify_channel`, `font_scale`, `theme`, `created_at` | `own_profile`: เจ้าของหรือ `is_admin()` |
| `plants` | `id` (PK), `name` (unique), `category` (`พืชไร่`/`พืชสวน`), `description`, `image_url`, `search` (tsvector), `updated_at` | อ่านได้ทุกคน (`read_plants`), แก้ไขเฉพาะ `is_admin()` |
| `varieties` | `id` (PK), `plant_id` (-> `plants`), `name`, `trees_per_rai`, `spacing_m`, `price_per_tree`, `sunlight`, `water_note`, `fertilizer_note`, `harvest_start_year`, `description`, `verified`, `updated_at` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `growth_stages` | `id` (PK), `variety_id` (-> `varieties`), `stage_order`, `stage_name`, `age_from_month`, `age_to_month`, `water_l_per_tree_week`, `fertilizer_formula`, `fertilizer_g_per_tree`, `note` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `growth_metrics` | `id` (PK), `variety_id` (-> `varieties`), `age_year`, `height_cm`, `canopy_cm`, `yield_kg_per_tree`, `water_l_per_week`, `fertilizer_g_per_year`, `cost_per_rai` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `gardens` | `id` (PK), `user_id` (-> `profiles`), `name`, `plant_id` (-> `plants`, เพิ่มใน `003`), `variety_id` (-> `varieties`), `area_rai`, `tree_count`, `planted_on`, `location_note` (`003`), `photo_url` (`003`), `lat`, `lon`, `created_at` | `own_gardens`: `user_id = auth.uid()` หรือ `is_admin()` |
| `garden_logs` | `id` (PK), `garden_id` (-> `gardens`), `log_type` (`water`/`fertilize`/`medicine`/`harvest`/`note`), `amount`, `unit`, `note`, `photo_url`, `logged_at` | `own_garden_logs`: ตรวจผ่านเจ้าของ `gardens` หรือ `is_admin()` |
| `reminders` | `id` (PK), `user_id` (-> `profiles`), `garden_id` (-> `gardens`), `type`, `title`, `due_at`, `repeat_days`, `done`, `source` | `own_reminders`: เจ้าของหรือ `is_admin()` |
| `diseases` | `id` (PK), `name` (unique), `symptoms`, `cause`, `severity_guide`, `prevention`, `image_url`, `verified`, `search` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `plant_diseases` | `plant_id` (-> `plants`), `disease_id` (-> `diseases`) | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `treatments` | `id` (PK), `disease_id` (-> `diseases`), `severity`, `method`, `chemical_name`, `dosage`, `safety_warning`, `duration_days`, `step_order` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `diagnosis_cases` | `id` (PK), `user_id` (-> `profiles`), `garden_id`, `plant_id`, `image_url`, `ai_disease_name`, `disease_id`, `severity`, `ai_confidence`, `ai_raw`, `treatment_plan`, `status`, `created_at` | `own_diagnosis_cases`: เจ้าของหรือ `is_admin()` |
| `case_followups` | `id` (PK), `case_id` (-> `diagnosis_cases`), `result_photo_url`, `rating`, `outcome`, `user_note`, `confirmed_at` | `own_followups`: ตรวจผ่านเจ้าของ `diagnosis_cases` |
| `kb_approved` | `id` (PK), `case_id` (-> `diagnosis_cases`), `disease_id`, `summary`, `approved_by`, `approved_at` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `ledger_entries` | `id` (PK), `user_id` (-> `profiles`), `garden_id` (-> `gardens`), `entry_type` (`income`/`expense`), `category`, `amount`, `note`, `entry_date`, `source` | `own_ledger_entries`: เจ้าของหรือ `is_admin()` |
| `farm_plans` | `id` (PK), `user_id` (-> `profiles`), `name`, `variety_id` (-> `varieties`), `area_rai`, `tree_count`, `inputs`, `result`, `summary_text`, `created_at` | `own_farm_plans`: เจ้าของหรือ `is_admin()` |
| `chat_messages` | `id` (PK), `user_id` (-> `profiles`), `role` (`user`/`assistant`), `content`, `context`, `created_at` | `own_chat_messages`: เจ้าของหรือ `is_admin()` |
| `popular_questions` | `question` (PK), `count`, `updated_at` | อ่านได้ทุกคน, แก้ไขเฉพาะ `is_admin()` |
| `usage_stats` | `id` (PK), `event`, `user_id`, `meta`, `created_at` | insert ได้ทุกคน, select เฉพาะ `is_admin()` |
| `mock_notifications` | `id` (PK), `user_id` (-> `profiles`), `channel`, `message`, `created_at` | `own_mock_notifications`: เจ้าของหรือ `is_admin()` |

---

## 4. Edge Functions (`supabase/functions/`)

| ฟังก์ชัน | หน้าที่ | Input | Output |
|---|---|---|---|
| `chat` (`supabase/functions/chat/index.ts`) | แชตผู้ช่วยสวนด้วย Gemini API + RAG context + ประวัติ 8 ข้อความล่าสุด (มี fallback chain) | `{ message, contextText?, history? }` | SSE stream (`data: {"delta":"..."}` จบด้วย `{"done":true}`) หรือ `{ error, message }` |
| `diagnose` (`supabase/functions/diagnose/index.ts`) | วิเคราะห์รูปอาการพืชเบื้องต้นด้วย Gemini API (มี fallback chain) | `{ imageBase64, mimeType?, plantName? }` | `{ disease_name, severity, confidence, steps }` หรือ `{ error, message }` |

---

## 5. ระบบล็อกอินและสิทธิ์ (`role`)
- **การจัดการ Session**: `AuthProvider` (`src/features/auth/hooks/AuthContext.tsx`) ใช้ `supabase.auth.getSession()` และ `onAuthStateChange` พร้อมดึง/สร้างแถวใน `profiles` ผ่าน `getOrCreateProfile` (`src/features/auth/api.ts`) และ trigger `handle_new_user()` (`002_fix_auth_trigger_search_path.sql`).
- **การตรวจสิทธิ์ฝั่ง UI**: `RequireAuth` ตรวจ `user` (ไม่ล็อกอินส่งไป `/auth`), `RequireAdmin` ตรวจ `profile?.role === 'admin'` (ไม่ใช่แอดมินส่งกลับ `/`).
- **การตรวจสิทธิ์ฝั่ง DB**: ฟังก์ชัน `is_admin()` เช็ก `profiles.role = 'admin'` ใน RLS ของตารางอ้างอิง (`plants`, `varieties`, `diseases` ฯลฯ).

---

## 6. ฟีเจอร์ที่ใช้ข้อมูลจำลอง (Mock) หรือยังไม่เสร็จ
1. **หน้าแรก (`/`)**: ยังเป็น `HomePlaceholder` (`"กำลังพัฒนา"`)
2. **Mascot (`src/components/mascot/Mascot.tsx`)**: ยังเป็นไอคอน placeholder
3. **แจ้งเตือน LINE / SMS (`src/features/settings/components/SettingsPage.tsx`)**: บันทึกลง `mock_notifications` และแสดงตัวอย่างข้อความบนหน้าจอ (โหมดสาธิต ไม่ส่งจริง)
4. **ข้อมูลกราฟ (`growth_metrics`)**: ยังไม่มีหน้าจอแสดงกราฟ Recharts บนหน้า `/library/:id`
5. **ความถี่รดน้ำรายพืช**: ใน `garden` ยังใช้ค่าเริ่มต้น 2 วัน

---

## 7. ตำแหน่งไฟล์และตารางของฟีเจอร์ที่ระบุ
1. **พยากรณ์อากาศ**: `src/lib/weather.ts`, `src/features/weather/` (`api.ts`, `types.ts`, `hooks/useWeather.ts`, `components/WeatherPage.tsx`) — ใช้ Open-Meteo API + `localStorage` (ไม่ใช้ตาราง DB)
2. **เครื่องคำนวณ**: `src/lib/calc.ts`, `src/features/calculator/` (`types.ts`, `components/CalculatorPage.tsx`) — คำนวณในเบราว์เซอร์ (ไม่ใช้ตาราง DB)
3. **ฟังก์ชันผสมสาร**: `calculateSprayMix` ใน `src/lib/calc.ts` และแท็บ `"ผสมสาร/น้ำ"` ใน `src/features/calculator/components/CalculatorPage.tsx` (ไม่ใช้ตาราง DB)
4. **บัญชีครัวเรือน**: `src/features/ledger/` (`api.ts`, `types.ts`, `hooks/useLedger.ts`, `components/LedgerPage.tsx`) — ตาราง `ledger_entries`
5. **วางแผนทำไร่ (คำนวณกำไรสุทธิ)**: `src/features/planner/` (`api.ts`, `types.ts`, `hooks/usePlanner.ts`, `components/PlannerPage.tsx`) — ตาราง `farm_plans` และ `varieties` / `plants`
6. **ระบบ admin อนุมัติ**: `src/features/admin/` (`api.ts`, `types.ts`, `hooks/useAdmin.ts`, `components/AdminPage.tsx`) — ตาราง `plants`, `varieties` (`verified`), `diseases` (`verified`)

# PROJECT_STATE.md — Smart Farm Intelligence Platform

สถานะปัจจุบันของโปรเจกต์ `smart-farm` หลังการตรวจสอบคุณภาพ (System Audit) และการปรับปรุง Phase P0–P2

---

## 1. ภาพรวมเทคโนโลยีและสถาปัตยกรรม
- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + React Router + TanStack React Query + Leaflet
- **Backend / Database**: Supabase (PostgreSQL + PostGIS + Auth + Storage + Realtime + Edge Functions)
- **External AI / Geo Services**:
  - Google Gemini API (`GEMINI_MODEL = 'gemini-2.5-flash'` พร้อม `FALLBACK_MODELS` เริ่มด้วย `gemini-2.5-flash-lite`)
  - Copernicus Data Space Ecosystem / CDSE (Sentinel-2 Statistical API & Process API)
  - Open-Meteo Forecast API (พยากรณ์อากาศ)
  - OpenStreetMap Nominatim (Reverse Geocoding ระดับตำบล/อำเภอ/จังหวัด)
- **Deployment**:
  - Frontend Production: Vercel (`https://smart-farm-theta-azure.vercel.app`) เชื่อม GitHub branch `main`
  - Supabase Project Ref: `kmbhvostubffvuoxegwj`

---

## 2. ฐานข้อมูลและ Migrations (`supabase/migrations/`)
ฐานข้อมูลปัจจุบันมี **30 ตาราง** ครอบคลุม 12 ไฟล์ Migration (`001` ถึง `012`):
- `001_init.sql` (20 ตาราง): `profiles`, `plants`, `varieties`, `growth_stages`, `growth_metrics`, `gardens`, `garden_logs`, `reminders`, `diseases`, `plant_diseases`, `treatments`, `diagnosis_cases`, `case_followups`, `kb_approved`, `ledger_entries`, `farm_plans`, `chat_messages`, `popular_questions`, `usage_stats`, `mock_notifications`
- `002_fix_auth_trigger_search_path.sql` — Trigger/Auth search_path fix
- `003_garden.sql` — นโยบาย/ฟังก์ชันเพิ่มเติมสำหรับแปลงเกษตร
- `004_storage_case_photos.sql` — Storage buckets และ Policies สำหรับรูปวินิจฉัยโรคพืช
- `005_crops_calculator.sql` — ตาราง `crops` (+1 ตาราง) สำหรับเครื่องคำนวณ
- `006_admin_approvals.sql` — ตาราง `approval_logs` (+1 ตาราง) และ RPC `process_approval`
- `007_phase1_security_telemetry.sql` — `telemetry_events`, `ai_request_logs` (+2 ตาราง)
- `008_phase2_gis_postgis.sql` — PostGIS + ตาราง `farm_plots` (+1 ตาราง)
- `009_phase3_4_5_satellite_geoai.sql` — `satellite_scenes`, `vegetation_indices`, `analysis_jobs`, `anomaly_events`, `field_observations` (+5 ตาราง)
- `010_phase6_rubber_kb.sql` — Seed พืชนำร่องภาคใต้ (`ยางพารา`, `ปาล์มน้ำมัน`, `crops`)
- `011_phase8_trim_library_4_plants.sql` — คัดกรองคลังพืชหลักภาคใต้ 4 ชนิด (`ยางพารา`, `ปาล์มน้ำมัน`, `ทุเรียน`, `มะม่วง`)
- `012_technical_review_geoai_quality.sql` — อัปเกรดคอลัมน์คุณภาพดาวเทียม/GeoAI (`processing_version`, baseline metadata, SCL breakdown) และการตั้ง Private buckets

---

## 3. Supabase Edge Functions (`supabase/functions/`)
ทั้ง 5 ฟังก์ชันใช้ User JWT verification (`auth.getUser()`) ฝั่งเซิร์ฟเวอร์:
1. `chat` — ผู้ช่วย GeoAI / การเกษตร (Gemini)
2. `diagnose` — หมอพืชวิเคราะห์อาการและรูปภาพ (Gemini)
3. `parse-ledger` — แยกข้อความ/เสียงเป็นรายการบัญชีครัวเรือน (Gemini JSON Schema)
4. `satellite-sync` — ดึงดัชนี NDVI/NDMI จริงจาก Copernicus CDSE (หรือสร้าง Demo Synthetic เมื่อยังไม่ตั้งค่า CDSE Secret)
5. `geoai-analyze` — วิเคราะห์ความเปลี่ยนแปลงเชิงพื้นที่ Multi-pass + Baseline และอธิบายผลด้วย Gemini (พร้อม Rule-based fallback)

---

## 4. Environment Variables & Secrets (ชื่อตัวแปรเท่านั้น)
- **Frontend (Vercel / `.env`)**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- **Supabase Edge Function Secrets**: `GEMINI_API_KEY`, `CDSE_CLIENT_ID`, `CDSE_CLIENT_SECRET`

---

## 5. การปรับปรุงล่าสุด (Audit Roadmap P0 + P1 + P2)
- **P0 — Stability, Security UX & Correctness**:
  - รวมศูนย์ `getFreshAccessToken` + `fetchEdgeWithAuth` (`src/lib/supabase.ts`) และอัปเกรด `chat`, `diagnose`, `parse-ledger` ให้รีเฟรช JWT อัตโนมัติเมื่อ `401`
  - รวมศูนย์ `getBangkokDateString()` (`src/lib/date.ts`) แก้บั๊กวันที่ UTC+0 หลังเที่ยงคืนในหน้าเพิ่มแปลง (`GardenFormPage.tsx`), บัญชีครัวเรือน (`LedgerPage.tsx`), `telemetry.ts` และ `ledger/api.ts`
  - เชื่อม Query Parameter `?crop=...` ร่วมกับ `?areaRai=...` ใน `CalculatorPage.tsx` (พร้อมปุ่มไม่บีบตัดคำบนมือถือ)
  - รวมศูนย์ `inferCropTypeFromPlantName()` (`src/features/garden/types.ts`) ให้รองรับไม้ผลตรงตามฐานข้อมูล GIS
  - เพิ่ม `<ConfirmDialog>` และ Error Alert ในการลบพืช/พันธุ์พืช/โรคพืชใน `AdminPage.tsx` (พร้อมแก้โค้ดประกาศซ้ำ)
- **P1 — Backend Models, Admin Thai Localization & Mobile UI**:
  - ปรับ `GEMINI_MODEL = 'gemini-2.5-flash'` ใน `chat`, `diagnose`, `parse-ledger`, `geoai-analyze` พร้อม `console.time` และ early-abort เมื่อ Key ไม่ถูกต้องใน `geoai-analyze`
  - แปลสถานะ Review / Job Type / Source Mode / Job Status ใน `AdminSatelliteMonitorPanel.tsx`, เพิ่มป้ายฟีเจอร์ `satellite`/`geoai` ใน `AdminAnalyticsPanel.tsx`, อัปเดตข้อความ PostGIS fallback ใน `AdminHealthPanel.tsx`
  - ปรับปุ่มลัดหน้าแรก (`HomePage.tsx`) และชื่อรองแถบด้านบน (`UserLayout.tsx`) ไม่ให้ตัดคำขาดบนจอมือถือ 390px
- **P2 — Code Health, Maintainability & Tests**:
  - แยก Context definitions/hooks ออกจาก Provider files (`themeContextDef.ts`, `authContextDef.ts`, `useOverlay.ts`) และเลิกใช้ `useEffect` sync state ใน `AuthContext.tsx` / `SettingsPage.tsx` เพื่อลดคำเตือน React Fast Refresh & Lint เหลือ 0
  - รวมแหล่งข้อมูลเมนูใน `MorePage.tsx` ใช้ `navigationConfig.ts` ร่วมกับ Sidebar/BottomNav
  - เพิ่มชุดทดสอบย่อย `tests/audit-fixes.test.ts` สำหรับวันที่เวลาไทย การจับคู่พืช และการแปลงชนิดพืช GIS

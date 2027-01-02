อัปเดตล่าสุด: 2026-12-27

# HANDOFF — Smart Farm Intelligence Platform

## 1) สถานะโมดูลและระบบทั้งหมด (Phases 0–8 + GIS Parcel Precision + Cross-Module Integration)

### Core Platform (GIS • Sentinel-2 • GeoAI • Southern Thailand Agriculture)
- **`Auth & Security` (`/auth`)**: เสร็จแล้ว (Login/Register, `RequireAuth`, `RequireAdmin`, `007` RLS/Audit/Rate-limit)
- **`Home Dashboard` (`/`)**: เสร็จแล้ว (`HomePage` แสดงอากาศวันนี้, การ์ดแจ้งเตือน GeoAI เร่งด่วน, แผนที่ภาพรวมแปลงพร้อมสีสุขภาพ NDVI/GeoAI และทางลัด 6 เมนู)
- **`GIS Plots & Gardens` (`/garden`, `/garden/new`, `/garden/:id`)**: เสร็จแล้ว
  - `farm_plots` PostGIS (`008`) คำนวณไร่อัตโนมัติ + ซิงค์ `gardens`
  - `PlotBoundaryEditor`: แผนที่ดาวเทียมซ้อนชื่อถนน/หมู่บ้าน (`Hybrid Labels`), เป้าเล็ง (+) แม่นยำสูง, เดินปัก GPS มือถือ (`watchPosition`), นำเข้า `.kml`/`.geojson`/ลิงก์ Google Maps, ปุ่มโหลดสวนตัวอย่างภาคใต้ 3 พื้นที่ (ท่าชนะ, ฉวาง, คอหงส์), และค้นหาชื่อตำบล/พิกัด
  - `PlotOverviewMap`: แสดงขอบเขตแยกสีตามระดับความผิดปกติของ GeoAI/NDVI, Legend สุขภาพแปลง, และโหมดจำลองโซน NDVI (`Demo Grid`) เมื่อไม่มีภาพ Raster
- **`Satellite & GeoAI Analysis` (`/analysis`, `/plots/:plotId/analysis`)**: เสร็จแล้ว
  - Edge Function `satellite-sync` (Copernicus CDSE Sentinel-2 + SCL Cloud Mask + ฝน Open-Meteo + โหมดสาธิตแบบโปร่งใส)
  - Edge Function `geoai-analyze` (Deterministic Z-score / Delta / Spatial StdDev / ฤดูผลัดใบยางพารา + Gemini อธิบายภาษาไทย)
  - กราฟแนวโน้ม NDVI/NDMI เทียบฝน (Recharts), ฟอร์มยืนยันภาคสนาม `field_observations`, ปุ่มถามผู้ช่วย AI พร้อมบริบทแปลง, คัดลอกรายงาน และพิมพ์รายงาน
- **`Context-Aware Chat AI` (`/chat`)**: เสร็จแล้ว (SSE Streaming, ประวัติ 8 ข้อความล่าสุด, Web Speech API `th-TH`, ดึงบริบท `farm_plots` + `vegetation_indices` + `anomaly_events` + `plants`/`diseases`, รองรับ `?q=...`)
- **`Rubber Pilot Library` (`/library`, `/library/:id`)**: เสร็จแล้ว (คง 4 พืชหลักภาคใต้: ยางพารา, ปาล์มน้ำมัน, ทุเรียน, มะม่วง; คู่มือ NDVI/NDMI และกราฟ `growth_metrics` ด้วย Recharts)
- **`Admin Workspace` (`/admin?section=...`)**: เสร็จแล้ว (`AdminLayout` Desktop Sidebar: Analytics จริงไม่เปิดเผย PII, Approvals + `approval_logs`, Satellite & GeoAI Monitor จาก `009`, System Health & PostGIS Check จาก `007`)

### Secondary Tools (เชื่อมกับแปลง GIS แล้ว)
- **`Weather` (`/weather`)**: Open-Meteo 7 วัน + GPS ความแม่นยำสูง + Reverse Geocode OSM Nominatim ภาษาไทย + แคช `localStorage`
- **`Calculator` (`/calculator`)**: คำนวณจำนวนต้น, ปุ๋ย, น้ำ + `CropPicker` จากตาราง `crops` (`005`) + ดึงพื้นที่จากแปลง GIS ของฉัน (และรับ `?areaRai=`)
- **`Ledger` (`/ledger`)**: บัญชีรายรับ-รายจ่าย + ปุ่มพูด AI (`parse-ledger`) + ผูก/กรองรายการตามแปลงเกษตร (`garden_id`, รองรับ `?gardenId=`)
- **`Planner` (`/planner`)**: วางแผนต้นทุน-รายได้ + สวิตช์เปิด/ปิดกำไรสุทธิ + ดึงพื้นที่/จำนวนต้นจากแปลง GIS (และรับ `?areaRai=&name=&trees=`)
- **`Settings` (`/settings`)**: ธีมมืด/สว่าง, ขนาดตัวอักษร (`--font-scale`), แก้ไข `profiles` (ตัดช่องทาง LINE/SMS และตัวทดสอบแจ้งเตือนจำลองออกเพื่อลดภาระงบประมาณ)
- **`Docs` (`/docs`) & `PlantDoctor` (`/doctor` Legacy)**: `/docs` แยก lazy-load พร้อมแผนภาพ Mermaid & SVG; `/doctor` ถอดจาก BottomNav/Home เพื่อลดบทบาทตามแผน แต่ยังคง route และตารางเดิมไว้เพื่อความเข้ากันได้

---

## 2) ไฟล์ SQL Migrations (`supabase/migrations/`)

| ลำดับ | ไฟล์ | สถานะใน Supabase |
|---|---|---|
| 1 | `001_init.sql` – `006_admin_approvals.sql` (+ `seed/plants.sql`) | รันใน Supabase แล้ว |
| 2 | `007_phase1_security_telemetry.sql` | รันใน Supabase แล้ว |
| 3 | `008_phase2_gis_postgis.sql` | รันใน Supabase แล้ว |
| 4 | `009_phase3_4_5_satellite_geoai.sql` | รันใน Supabase แล้ว |
| 5 | `010_phase6_rubber_kb.sql` | รันใน Supabase แล้ว |
| 6 | `011_phase8_trim_library_4_plants.sql` | รันใน Supabase แล้ว (4 พืช: ยางพารา, ปาล์มน้ำมัน, ทุเรียน, มะม่วง — ไม่มีมังคุดใน DB) |
| 7 | `012_technical_review_geoai_quality.sql` | **ต้องนำไป Run ใน SQL Editor** (Security Private Buckets `case-photos`/`garden-photos`, REVOKE/GRANT RPC, Baseline columns & Field Observation QC + `get_admin_satellite_overview`) |

### Edge Functions ที่อัปเดตล่าสุด (Audit P0–P2 & Technical Review `012`)
- `satellite-sync` (บันทึก Band resolution `NDVI 10m / NDMI B11 20m resampled`, SCL classes, `processing_version`)
- `geoai-analyze` (Context-aware Plot Baseline, Multi-pass confirmation, `GEMINI_MODEL = 'gemini-2.5-flash'`, Early-abort on `API_KEY_INVALID`)
- `chat`, `diagnose`, `parse-ledger` (อัปเดต `GEMINI_MODEL = 'gemini-2.5-flash'` และฝั่งหน้าเว็บใช้ `fetchEdgeWithAuth` รีเฟรช JWT อัตโนมัติเมื่อ `401`)

---

## 3) Edge Functions & Secrets

### Edge Functions ที่ใช้งานใน `supabase/functions/`
- `chat` • `diagnose` • `parse-ledger` • `satellite-sync` • `geoai-analyze`

### Environment Variables / Secrets (ชื่อตัวแปรเท่านั้น ห้ามใส่ค่าจริงในเอกสาร)
- **Frontend (`.env` และ Vercel Environment Variables)**:
  - `VITE_SUPABASE_URL` (`https://<project-ref>.supabase.co`)
  - `VITE_SUPABASE_ANON_KEY`
- **Supabase Edge Function Secrets**:
  - `GEMINI_API_KEY` (จำเป็นสำหรับ `chat`, `diagnose`, `parse-ledger`, `geoai-analyze`)
  - `CDSE_CLIENT_ID`, `CDSE_CLIENT_SECRET` (ตัวเลือกสำหรับข้อมูลดาวเทียม Sentinel-2 จริงจาก Copernicus CDSE; หากยังไม่ตั้ง ระบบทำงานในโหมดสาธิตแบบแจ้งชัดเจน)

---

## 4) ผลตรวจและสถานะทางเทคนิค
- **Centralized Overlay & Navigation (Phase 0.5)**:
  - `OverlayProvider` (`src/components/overlay/OverlayManager.tsx`) + `FloatingWindow.tsx` คุม Single Active Overlay, Browser Back/Forward (`popstate`), Route Auto-close, Focus Restore, Escape, Scroll Lock และ Z-index เหนือ Leaflet (`1100–1500`)
  - Desktop Collapsible Sidebar ใน `UserLayout` & `AdminLayout`, Mobile Bottom Sheet (`QuickMenuOverlay`), และ GIS Contextual Tool Drawer ใน `PlotAnalysisPage`
- **Code Splitting (`src/App.tsx`)**: แยก lazy-load ทุกหน้าย่อยและหน้าหนัก (`AdminPage`, `DocsPage`, `PlotAnalysisPage`, `GardenFormPage`, `GardenListPage`, `GardenDetailPage`, `ChatPage`, `LedgerPage`, `PlannerPage`, `CalculatorPage`, `WeatherPage`, `SettingsPage`, `MorePage`, `PlantDetailPage`, `PlantDoctorPage`) เพื่อลดขนาด Bundle เริ่มต้น
- **Audit Hardening & Clean Code (P0–P2)**:
  - สถานะโปรเจกต์รวมศูนย์อยู่ที่ [PROJECT_STATE.md](./PROJECT_STATE.md)
  - แก้ปัญหา 1-hour JWT expiration ด้วย `fetchEdgeWithAuth`, รวมศูนย์เวลาไทย `getBangkokDateString`, เชื่อม `?crop=` ใน `CalculatorPage`, เพิ่มยืนยันก่อนลบข้อมูลใน `AdminPage`
  - ปรับปรุง React Fast Refresh & `oxlint` จนผ่าน **0 errors / 0 warnings** และเพิ่มชุดทดสอบ `tests/audit-fixes.test.ts`
- **ข้อสังเกตเดิม**: ข้อมูลดาวเทียมจริงจาก CDSE ต้องตั้ง `CDSE_CLIENT_ID` / `CDSE_CLIENT_SECRET` เพิ่มหากต้องการใช้งานข้อมูลภาพจริงแทน Demo Synthetic (ส่วนระบบแจ้งเตือน LINE/SMS ใน `/settings` ถูกตัดออกแล้ว เพื่อลดค่าใช้จ่ายระบบภายนอก)

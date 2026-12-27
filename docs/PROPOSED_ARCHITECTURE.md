# สถาปัตยกรรมเป้าหมายที่เสนอและแผนการพัฒนา (PROPOSED ARCHITECTURE)

> **สถานะเอกสาร:** Phase 0 — System Audit (เอกสารออกแบบสถาปัตยกรรมเป้าหมายเพื่อขออนุมัติก่อนเริ่ม Phase 1)  
> **วิสัยทัศน์:** **Smart Farm Intelligence Platform** (Satellite + GIS + GeoAI สำหรับเกษตรกรรมภาคใต้ — พืชนำร่อง: ยางพารา)

---

## 1. ภาพรวมสถาปัตยกรรมเป้าหมาย (Target System Architecture)

```mermaid
flowchart TB
    subgraph Client["Frontend PWA (React 19 + Vite 8 + Tailwind CSS 4)"]
        direction LR
        subgraph UserWS["User Workspace (Mobile-First + Map View)"]
            U_Dash["หน้าแรก: Map + Plot Health Summary"]
            U_Farms["จัดการฟาร์มและแปลง GIS (Leaflet Draw)"]
            U_Analysis["Plot Analysis (NDVI / NDMI / Timeline / GeoAI)"]
            U_Chat["GeoAI Assistant (Context-Aware)"]
            U_Tools["Secondary Tools: Weather, Ledger, Planner, Calc, KB"]
        end
        subgraph AdminWS["Admin Workspace (Desktop Sidebar Layout)"]
            A_KPI["Analytics Dashboard (Active Users, Events, Errors)"]
            A_Jobs["Satellite Jobs & GeoAI Queue Monitor"]
            A_KB["Rubber KB & Approval Queue"]
            A_Health["System Health & Config Diagnostics"]
        end
    end

    subgraph Supabase["Supabase Platform (PostgreSQL + PostGIS + Auth + Storage)"]
        direction TB
        Auth["Auth + RLS (is_admin(), owner checks)"]
        PG["PostgreSQL + PostGIS (extensions schema)\ngardens + farm_plots + satellite_scenes\nvegetation_indices + anomaly_events\nanalysis_jobs + telemetry_events"]
        Store["Storage Buckets\nsatellite-previews (Private/Signed URL), garden-photos"]
        EF["Edge Functions (Deno + Auth Guard + DB Quota)\nsatellite-sync | geoai-analyze | chat | parse-ledger | admin-health"]
    end

    subgraph External["External APIs"]
        CDSE["Copernicus CDSE\n(Catalog + Statistical/Process API)\nNDVI, NDMI, SCL Cloud Mask"]
        OM["Open-Meteo + OSM Nominatim\n(Rainfall, Temp, Reverse Geocode)"]
        Gemini["Google Gemini API\n(GeoAI Explanation จากตัวเลขสถิติจริง)"]
    end

    UserWS --> Auth
    AdminWS --> Auth
    Auth --> PG
    UserWS --> Store
    UserWS --> EF
    AdminWS --> EF
    EF --> PG
    EF --> Store
    EF --> CDSE
    EF --> Gemini
    UserWS --> OM
```

---

## 2. แนวทางออกแบบ 4 เสาหลักที่ตกลงร่วมกัน

### 2.1 การจัดการข้อมูลดาวเทียม (Satellite Data Pipeline — Hybrid CDSE Architecture)
1. **แหล่งข้อมูลหลัก:** **Copernicus Data Space Ecosystem (CDSE)** — Sentinel-2 Level-2A (มี `SCL` ตัดเมฆในตัว, `B04`, `B08`, `B11`)
2. **การเก็บ Cache & Job Orchestration เพื่อประหยัด Processing Units และไม่เกินขีดจำกัด Edge Function (256MB/2s):**
   - สร้างตาราง **`analysis_jobs`** จัดการคิวคำขอ (`pending -> fetching_scene -> computing_indices -> generating_explanation -> completed | failed`) พร้อมคอลัมน์ `idempotency_key` ป้องกันการเรียกซ้ำในแปลงและวันที่เดิม
   - สร้างตาราง **`satellite_scenes`** เก็บ metadata ภาพดาวเทียมที่ค้นพบ (Scene ID, Acquisition Date, Cloud Cover %, Tile ID) เพื่อใช้ร่วมกันระหว่างแปลงในภาคใต้ที่อยู่บริเวณใกล้เคียง
   - ภาพตัวอย่างดัชนีพืชขนาดเล็ก (`NDVI` / `NDMI` PNG Overlay ตาม Bounding Box ของแปลง) แคชลง Supabase Storage bucket `satellite-previews` ส่วนตัวเลขสถิติ (`mean`, `min`, `max`, `std_dev`, `valid_pixel_ratio`, `cloud_pct`) เก็บลง PostgreSQL ทันที ไม่ต้องเรียก API ซ้ำเมื่อผู้ใช้เปิดดูย้อนหลัง
3. **Demo / Honest Status Policy:** หากยังไม่ได้ตั้งค่า `CDSE_CLIENT_ID` / `CDSE_CLIENT_SECRET` ใน Supabase Secrets หรือภาพมีเมฆปกคลุมสูง (`valid_pixel_ratio < 0.30`) ระบบจะแสดงป้ายสถานะชัดเจน (เช่น *"ยังไม่เชื่อมต่อ CDSE — แสดงข้อมูลสาธิต"* หรือ *"ภาพมีเมฆปกคลุมสูง งดประมวลผล"*) โดยไม่หลอกผู้ใช้

### 2.2 โครงสร้างฐานข้อมูล GIS และความเข้ากันได้ย้อนหลัง (PostGIS + Existing `gardens`)
เพื่อ **ไม่ทำลายตาราง `gardens` เดิม (`001`–`003`) และไม่ทำลายประวัติ `garden_logs` หรือ `ledger_entries` ของผู้ใช้เดิม**:
1. เปิดส่วนขยาย PostGIS แบบปลอดภัย:
   ```sql
   create extension if not exists postgis with schema extensions;
   ```
2. **แนวทางเชื่อมต่อตารางเดิม (`gardens` -> `farm_plots`):**
   - ใช้ `gardens` เป็น **"ฟาร์ม / สวนหลัก (Farm Container)"** หรือแปลงหลักเดิม พร้อมเพิ่ม migration เชื่อมต่อให้บันทึก `lat`, `lon`, `area_rai`, `variety_id` จาก UI ให้ครบ
   - สร้างตารางลูก **`farm_plots`** (รองรับ 1 ฟาร์มมีได้หลายแปลงย่อย หรือแปลงเดียวแบบ 1:1) เก็บ:
     - `garden_id uuid references public.gardens(id) on delete cascade`
     - `user_id uuid not null references public.profiles(id) on delete cascade`
     - `boundary_geojson jsonb` (สำหรับแสดง/แก้ไขบน Leaflet ทันที)
     - `geom extensions.geometry(Polygon, 4326)` และ `centroid extensions.geometry(Point, 4326)` (สร้าง/อัปเดตด้วย trigger จาก GeoJSON หรือ WKT เพื่อให้ PostGIS คำนวณ `area_rai = ST_Area(geom::geography) / 1600.0` แม่นยำและสร้าง GIST Index ได้)
     - `crop_type text` (ค่าเริ่มต้นเน้น `rubber` / เชื่อม `plant_id`, `variety_id`), `planting_year int`, `rubber_phase text` (`immature` | `tapping` | `old`), `district text`, `province text`
   - ตั้ง Trigger auto-sync ค่าพื้นที่รวมและพิกัดกลางกลับไปยัง `gardens` เพื่อไม่ให้โมดูลเดิม (`garden`, `calculator`, `ledger`) เสียความเข้ากันได้
3. **ตัวเลือกเสริม:** สำหรับผู้ใช้ที่ยังไม่ได้วาดขอบเขต Polygon เต็มรูปแบบ สามารถปักหมุดจุด (`lat`, `lon`) + รัศมี/ขนาดแปลงเบื้องต้น แล้วสร้าง Boundary ทรงสี่เหลี่ยมชั่วคราวให้แก้ทีหลังได้

### 2.3 สถาปัตยกรรม GeoAI 3 ชั้น (Statistical Engine First -> Gemini Explainer -> Field Feedback)
เปลี่ยนจาก "ส่งรูปให้ LLM เดา" เป็น **กระบวนการวิเคราะห์เชิงพื้นที่ที่ตรวจสอบได้**:

1. **ชั้นที่ 1 — Statistical & Rule-Based Analyzer (Deterministic / TypeScript ใน Edge Function):**
   - คำนวณและบันทึกค่า **NDVI** = `(B08 - B04) / (B08 + B04)` (ความเขียว/ความหนาแน่นทรงพุ่ม) และ **NDMI** = `(B08 - B11) / (B08 + B11)` (ความชื้นใบ/ความเครียดจากแล้ง)
   - เปรียบเทียบ **3 มิติ:**
     - *Temporal Change ($\Delta$NDVI, $\Delta$NDMI):* เทียบกับรอบ 15–30 วันก่อนหน้า และค่าเฉลี่ยฐาน (Baseline) ของแปลงในช่วงฤดูกาลเดียวกัน
     - *Z-Score Anomaly:* ตรวจหาค่าที่ต่ำกว่าค่ามาตรฐานของแปลง (`z_score <= -1.5` เฝ้าระวัง, `<= -2.0` ผิดปกติชัดเจน)
     - *Spatial Heterogeneity (`std_dev` / Quadrant Split):* แยกว่าลดลงทั้งแปลง (อาจเป็นฤดูผลัดใบหรือแล้งรวม) หรือลดลงเป็นหย่อม ๆ (เสี่ยงโรคใบร่วง/รากเน่า/น้ำขังเฉพาะจุด)
   - สร้าง Structured Result ลงตาราง **`anomaly_events`** (`severity`, `anomaly_type`, `confidence`, `affected_metrics_json`, `status`)
2. **ชั้นที่ 2 — Farmer-Friendly GeoAI Explainer (Gemini API):**
   - รับ **เฉพาะตัวเลขสรุปที่ประมวลผลแล้ว + ช่วงอายุยางพารา + สภาพอากาศ Open-Meteo ล่าสุด + ประวัติ `garden_logs` ล่าสุด** เพื่อสรุปคำอธิบายภาษาไทย 3 ส่วน: *พบอะไร -> น่าจะเกิดจากอะไร (พร้อมข้อควรระวังเรื่องเมฆ/ผลัดใบ) -> แนะนำให้เดินสำรวจจุดไหนและทำอะไรต่อ*
3. **ชั้นที่ 3 — Ground-Truth Verification Loop:**
   - เกษตรกรสามารถกดยืนยันผลในแปลงจริง (*พบอาการจริง / ปกติ / ยังไม่แน่ใจ*) บันทึกลง **`field_observations`** พร้อมภาพถ่าย เพื่อนำมาปรับความแม่นยำและใช้แสดงใน Admin Analytics

### 2.4 การแยก 2 Workspaces และระบบ Admin Analytics ที่เชื่อถือได้ (Real Telemetry, Zero PII)
1. **แยก Shell Layout ชัดเจน (`App.tsx` + `Layout`):**
   - **User Workspace (`UserLayout`):** Mobile-first + รองรับจอใหญ่เมื่อดูแผนที่ GIS (`max-w-5xl` บนหน้าแผนที่/วิเคราะห์); ปรับ `BottomNav` 5 ปุ่มให้ตรงจุดเน้นใหม่:
     1. `หน้าแรก` (`/`) — Map & Plot Summary Dashboard
     2. `แปลง GIS` (`/garden` / `/plots`) — รายการฟาร์มและแปลงบนแผนที่
     3. `วิเคราะห์` (`/plots/:id/analysis` หรือปุ่มลัดแปลงล่าสุด) — Satellite NDVI/NDMI & GeoAI
     4. `ผู้ช่วย AI` (`/chat`) — แชตที่รู้จักข้อมูลแปลงและดัชนีพืชจริง
     5. `เพิ่มเติม` (`/more`) — คลังความรู้ยางพารา, พยากรณ์อากาศ, เครื่องคำนวณ, บัญชีครัวเรือน, วางแผน, ตั้งค่า, เอกสาร (และทางเข้า Admin เฉพาะ `role = 'admin'`)
   - **Admin Workspace (`AdminLayout`):** แสดงผลเต็มความกว้างหน้าจอ (Desktop Sidebar + HeaderBar ไม่ใช้ BottomNav ของผู้ใช้) ประกอบด้วย 5 แท็บหลัก:
     1. `Overview & Analytics` — DAU/WAU/MAU จริง, แนวโน้มจำนวนแปลง/พื้นที่ GIS (ไร่), อัตราการใช้ GeoAI/Satellite, อัตราสำเร็จ-ล้มเหลวของงานวิเคราะห์
     2. `Approvals & KB` — คิวอนุมัติเดิมจาก `006` (ปรับรองรับ Rubber KB และค่อย ๆ ลดการผูกมัดกับ `diagnosis_cases`)
     3. `Satellite & GeoAI Monitor` — ติดตามสถานะ `analysis_jobs`, การใช้โควตา CDSE/Gemini, Anomaly ที่ถูกตรวจพบและผลตอบรับจากเกษตรกร
     4. `System Health` — ตรวจสอบสถานะ Edge Functions, PostGIS, Open-Meteo, Latency และ Error Log สรุป (ไม่เปิดเผย Key/PII)
     5. `Rubber Knowledge Manager` — จัดการข้อมูลสายพันธุ์ยางพาราภาคใต้ (เช่น RRIM 600, RRIT 251) ช่วงอายุ และค่าเกณฑ์ NDVI/NDMI
2. **ระบบเก็บสถิติจริง (Privacy-Preserving Analytics Pipeline):**
   - ปรับปรุง `usage_stats` หรือเพิ่มตาราง **`telemetry_events`** + **`daily_analytics_rollups`**:
     - เปลี่ยน RLS policy จาก `with check (true)` เป็นรับบันทึกผ่าน RPC/Helper ที่ผูก `auth.uid()` (หรือ `session_hash` แบบไม่ระบุตัวตน) และไม่เก็บอีเมล/เบอร์โทร/พิกัดละเอียดในตาราง Analytics
     - บันทึกตาม **Meaningful Business Events** เท่านั้น (เช่น `plot_created`, `satellite_sync_completed`, `geoai_explained`, `field_verified`, `ledger_voice_saved`, `edge_error`) พร้อม Client Deduplication ระดับ Session เพื่อไม่นับการ Refresh หน้าเว็บซ้ำเป็น Active User
     - สร้าง **Security-Definer RPCs** (`get_admin_analytics_summary`, `get_admin_system_health`) ตรวจ `is_admin()` ฝั่ง PostgreSQL เพื่อส่งเฉพาะยอดรวมสถิติให้หน้า Admin Dashboard

---

## 3. แผนการปรับปรุงแบ่งเป็นเฟส (Adjusted Master Plan Roadmap)

> อ้างอิงโครงสร้างแผนแม่บทเดิมและปรับรายละเอียดให้ตรงกับผลการสำรวจโค้ดจริงใน Phase 0

| Phase | ชื่อเฟส | ขอบเขตงานหลัก | จุดเปลี่ยนสำคัญต่อระบบเดิม |
| :---: | :--- | :--- | :--- |
| **Phase 0** | **System Audit (ปัจจุบัน)** | สำรวจทั้ง Repo, DB, Edge Functions, Build และจัดทำเอกสาร Audit 6 ฉบับ | **เสร็จสิ้น** — รอผู้ใช้ตรวจสอบและอนุมัติก่อนเริ่ม Phase 1 |
| **Phase 1** | **Architecture Cleanup, Dual Workspace & Security Hardening** | 1. แยก `UserLayout` กับ `AdminLayout` (Desktop Sidebar)<br>2. ปรับ `BottomNav` & `HomePage` ลดระดับ `/doctor` (Soft Deprecate โดยไม่ทำลายตาราง `006`) และถอด `Mascot`/`PlaceholderPage`<br>3. Code-split `/docs` (Mermaid) เพื่อลด bundle size<br>4. เพิ่ม `auth.getUser()` + DB guard ให้ `chat` และปรับนโยบาย `usage_stats` | กระทบ UI Navigation และ Security ทันทีโดยไม่กระทบข้อมูลผู้ใช้เดิม |
| **Phase 2** | **GIS Foundation (`PostGIS` + Interactive Map + `farm_plots`)** | 1. Migration: เปิด `postgis` (`extensions`), สร้าง `farm_plots` + GIST Index + trigger คำนวณไร่ & sync กับ `gardens`<br>2. ติดตั้ง `leaflet` (+ draw/polygon plugin)<br>3. หน้าสร้าง/แก้ไขแปลงบนแผนที่จริง + ตรวจพื้นที่ภาคใต้ + บันทึก `lat`/`lon`/`area_rai` จริง | ปรับโมดูล `garden` ให้เป็น GIS เต็มรูปแบบ |
| **Phase 3** | **Satellite Data Pipeline (CDSE Sentinel-2 + Cache + Jobs)** | 1. Migration: `satellite_scenes`, `vegetation_indices`, `analysis_jobs` + Private Storage bucket `satellite-previews`<br>2. Edge Function `satellite-sync` เรียก CDSE Catalog + Statistical/Process API พร้อม `SCL` Cloud Mask<br>3. เชื่อมข้อมูลฝนจาก `src/lib/weather.ts` และมี Honest Demo/Cloud Guard | ระบบดาวเทียมจริงแบบประหยัดโควตาและรองรับ 256MB Edge Function |
| **Phase 4** | **Vegetation Index Analytics Dashboard** | 1. หน้า Plot Analysis แสดงการ์ด NDVI / NDMI, เกณฑ์สุขภาพ, Raster Preview Overlay บนแผนที่<br>2. กราฟ Time-series (`recharts`) เทียบแนวโน้ม 30–180 วัน + กราฟข้อมูลฝน | เปลี่ยนข้อมูลดิบดาวเทียมเป็นหน้าวิเคราะห์ระดับแปลง |
| **Phase 5** | **GeoAI Anomaly Detection & Farmer Assistant** | 1. Rule & Statistical Engine (`Z-score`, `Delta`, Seasonality/ผลัดใบยางพารา) บันทึก `anomaly_events`<br>2. Edge Function `geoai-analyze` ให้ Gemini อธิบายจากตัวเลขสถิติจริงเท่านั้น<br>3. อัปเกรด `ChatPage` ให้ดึง Context แปลงยางพารา+ดัชนีจริง + เพิ่ม `field_observations` feedback | หัวใจของ Smart Farm Intelligence Platform |
| **Phase 6** | **Rubber Pilot Knowledge Base (ภาคใต้)** | 1. ขยายข้อมูลคลังความรู้ (`plants`/`varieties`/`growth_stages`) เน้น **ยางพารา** (RRIM 600, RRIT 251) พร้อมแนวทางตีความ NDVI/NDMI และแสดงกราฟ `growth_metrics` ด้วย Recharts<br>2. เพิ่มหน้าเชื่อมโยงข้อมูลพืชภาคใต้กับ `crops` | ยกระดับ `/library` ให้สนับสนุนระบบ GeoAI |
| **Phase 7** | **Admin Workspace Analytics, Monitoring & Legacy Cleanup** | 1. หน้า Admin Analytics Dashboard (KPI จริงจาก `telemetry_events`) + Satellite Job Monitor + Health Check<br>2. ย้ายระบบอนุมัติ `006` จาก `diagnosis_cases` (หรือปิดรับเคสหมอพืช) และทำความสะอาด `ase-photos` / `plantdoctor` อย่างปลอดภัย | แอดมินบริหารระบบเชิงลึกได้ครบวงจร |
| **Phase 8** | **QA, Documentation Sync, Performance & Production Launch** | 1. ทดสอบ End-to-End ครบทุก Role + RLS Security Test + Mobile 375px<br>2. ซิงค์เอกสารใน `docs/` และ `/docs` ให้ตรงระบบใหม่ทั้งหมด<br>3. เตรียม Checklist ก่อนเปิดใช้งานจริงบน Vercel + Supabase | ปิดโครงการพร้อมส่งมอบ |

---

## 4. กลยุทธ์ Migration และ Rollback ที่ปลอดภัย (Database Safety Rules)

1. **ลำดับไฟล์ SQL ใหม่:** นับต่อจาก `006_admin_approvals.sql` เป็น `007_...sql`, `008_...sql`, ... โดย **ห้ามแก้ไขไฟล์ `001`–`006` เดิม**
2. **Idempotent Migrations:** ทุกไฟล์ใหม่ต้องใช้ `create extension if not exists`, `create table if not exists`, `add column if not exists`, `drop policy if exists ... create policy ...`
3. **Sync ประวัติ CLI ก่อนใช้งาน:** ก่อนเริ่มใช้ `supabase db push` กับ Remote (`smart-assist`) ควรตรวจและบันทึกสถานะ `001`–`006` ด้วย `supabase migration repair --status applied` เพื่อไม่ให้รันซ้ำ
4. **Rollback Plan ทุก Migration:** ทุกตารางใหม่และคอลัมน์ใหม่ต้องออกแบบแบบ Additive (เพิ่มใหม่/ไม่ลบคอลัมน์เดิมทันที) หากเกิดปัญหากับฟีเจอร์ใหม่ สามารถปิด Feature Flag บน UI หรือถอดเฉพาะ object ใหม่ (`DROP TABLE IF EXISTS ...`) โดยข้อมูลเดิมของเกษตรกรใน `profiles`, `gardens`, `ledger_entries`, `farm_plans` ยังอยู่ครบ 100%

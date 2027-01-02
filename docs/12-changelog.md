# 12. ประวัติการอัปเกรดและปรับปรุงระบบ (Changelog)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [12.1 สรุปการอัปเกรดรอบเตรียมขึ้นออนไลน์ (2026-12-20)](#121-สรุปการอัปเกรดรอบเตรียมขึ้นออนไลน์-2026-12-20)
- [12.2 รายละเอียดการอัปเกรดแต่ละรายการ](#122-รายละเอียดการอัปเกรดแต่ละรายการ)

---

## 12.1 สรุปการอัปเกรดรอบเตรียมขึ้นออนไลน์ (2026-12-20)
1. **ปุ่มย้อนกลับ (`BackButton`) มาตรฐานในทุกหน้าที่ไม่ใช่หน้าแรก**
2. **พยากรณ์อากาศ: แปลงพิกัด GPS เป็นชื่อสถานที่ภาษาไทย (OSM Nominatim)**
3. **เครื่องคำนวณ: เลือกพืชจากฐานข้อมูล `crops` (22 ชนิด) + ใส่ค่าแนะนำอัตโนมัติ**
4. **เครื่องคำนวณ: ปรับแท็บ "ผสมสาร/น้ำ" เป็น "คำนวณน้ำ" (ลบส่วนผสมสารเคมี)**
5. **วางแผนทำไร่: สวิตช์เปิด/ปิดการแสดงกำไรสุทธิ + ป้องกันการพิมพ์/คัดลอกเมื่อปิด**
6. **บัญชีครัวเรือน: ฟีเจอร์ "ปุ่มพูด" (`VoiceEntryDialog` + `parse-ledger` + `VoiceReviewTable`)**
7. **ระบบจัดการ Admin: คิวอนุมัติ ดูรายละเอียดครบ เปรียบเทียบก่อน/หลัง และ `approval_logs`**

---

## 12.2 รายละเอียดการอัปเกรดแต่ละรายการ
1. **ปุ่มย้อนกลับ (`BackButton`)**: สร้างคอมโพเนนต์ `src/components/ui/BackButton.tsx` วางมุมบนซ้ายทุกหน้า ขนาดแตะ ≥ 44px รองรับคีย์บอร์ด ถอยขั้นย่อยก่อนออก และถามยืนยันเมื่อมีข้อมูลยังไม่บันทึก
2. **พยากรณ์อากาศสถานที่ปัจจุบัน**: เพิ่ม `reverseGeocodeLocation` ผ่าน OpenStreetMap Nominatim (`accept-language=th`, Rate limit ≤ 1 ครั้ง/วินาที, แคชใน `localStorage`) แสดงตำบล/อำเภอ/จังหวัด/ประเทศ/พิกัด 4 ตำแหน่ง/ความแม่นยำ พร้อมข้อความ Error ภาษาไทยครบ 5 กรณี
3. **เครื่องคำนวณเลือกพืชจาก DB**: เพิ่ม migration `005_crops_calculator.sql` (ตาราง `crops` + RLS + 22 ชนิด) พร้อม `CropPicker` ค้นหาได้, เติมค่าแนะนำ + ป้าย `"แนะนำ"`, ปุ่ม `"คืนค่าแนะนำ"`, และถามยืนยันก่อนเขียนทับค่าที่ผู้ใช้แก้
4. **ปรับผสมสารเป็นคำนวณน้ำ**: เปลี่ยนฟังก์ชันเป็น `calculateWaterUsage` (ลิตร/วัน, ลิตร/รอบ, ถัง 200 ลิตร) และลบคำ/UI เกี่ยวกับการผสมสารเคมีออกทั้งหมด
5. **วางแผนทำไร่แสดง/ซ่อนกำไรสุทธิ**: เพิ่มสวิตช์ `"แสดงกำไรสุทธิ"` จำค่าใน `localStorage` แสดง `"ซ่อนกำไรสุทธิอยู่"` เมื่อปิด และไม่ส่งออกตัวเลขกำไรเมื่อกด `"พิมพ์รายงาน"` หรือ `"คัดลอกรายงานแผน"`
6. **ปุ่มพูดในบัญชีครัวเรือน**: เพิ่ม Web Speech API (`th-TH`, interim) + MediaRecorder fallback + Edge Function `parse-ledger` (JWT, Rate limit, JSON schema) + หน้า `VoiceReviewTable` ให้ตรวจ แก้ไข ลบ เพิ่มแถว และยืนยันก่อนบันทึกจริง
7. **ระบบ Admin ส่วนอนุมัติ**: เพิ่ม migration `006_admin_approvals.sql` (`approval_logs`, `get_admin_approval_queue`, `get_admin_approval_logs`, `process_approval`), `ApprovalQueueTable` (ค้นหา/กรอง/เรียง/แบ่งหน้า), `ApprovalDetailModal` (รูปขยาย, ดาวน์โหลด `.json`, ข้อมูลผู้ส่ง, ก่อน/หลัง, บังคับเหตุผลปฏิเสธ, กดก่อนหน้า/ถัดไป), และแจ้งผลในหน้าเคสของผู้ใช้
8. **ปรับปรุงประสิทธิภาพ AI (`chat` & `diagnose`)**: ตั้ง `thinkingConfig` ต่ำสุด, `maxOutputTokens: 2048`, `chat` แบบ SSE streaming + ส่งประวัติ 8 ข้อความล่าสุด + ปุ่ม `"ล้างแชต"`, `diagnose` ย่อรูป JPEG ≤ 1024px พร้อม `console.time` และ Fallback โมเดลอัตโนมัติ
9. **หน้าแรก (`/`)**: เปลี่ยนจาก placeholder เป็น `HomePage` แสดงอากาศวันนี้, สรุปสวน, เตือนรดน้ำ และเมนูลัด

---

## 12.3 การยกระดับสู่ Smart Farm Intelligence Platform (Phase 0–8, 2026-12-27)
1. **Phase 0 — System Audit**: สำรวจทั้งโปรเจกต์และจัดทำเอกสาร Audit 6 ฉบับ (`PROJECT_AUDIT`, `EXISTING_ROUTES`, `DATABASE_AUDIT`, `FEATURE_STATUS`, `TECHNICAL_RISKS`, `PROPOSED_ARCHITECTURE`)
2. **Phase 1 — Dual Workspace & Security**: แยก `UserLayout` และ `AdminLayout` (Desktop Sidebar), เพิ่มแผง Admin Analytics + Health Check (`007_phase1_security_telemetry.sql`), บังคับ `auth.getUser()` + DB rate limit ใน Edge Functions (`chat`, `diagnose`, `parse-ledger`), ลดบทบาท `/doctor` และลบไฟล์ไม่ได้ใช้ (`Mascot`, `PlaceholderPage`, starter assets)
3. **Phase 2 — GIS & PostGIS Plots**: เปิด `postgis` และตาราง `farm_plots` พร้อม Trigger คำนวณพื้นที่ (ไร่) และซิงค์ `gardens` (`008_phase2_gis_postgis.sql`), ติดตั้ง `leaflet` และสร้าง `PlotBoundaryEditor` / `PlotOverviewMap`
4. **Phase 3–4 — Sentinel-2 Satellite & Analytics Dashboard**: เพิ่ม `009_phase3_4_5_satellite_geoai.sql` (`satellite_scenes`, `vegetation_indices`, `analysis_jobs`, Private Bucket `satellite-previews`), Edge Function `satellite-sync` เชื่อม Copernicus CDSE พร้อม `SCL` Cloud Mask + ฝน Open-Meteo, หน้า `/analysis` & `/plots/:plotId/analysis` พร้อมกราฟ Recharts และโหมดสาธิตแบบโปร่งใส
5. **Phase 5 — GeoAI 3 ชั้น & Context Chat**: สร้าง Deterministic Statistical Engine (`src/lib/geoai.ts`: Z-score, Delta, Spatial StdDev, แยกฤดูผลัดใบยางพาราภาคใต้) + Edge Function `geoai-analyze` + ฟอร์มยืนยันภาคสนาม `field_observations` + อัปเกรด `/chat` ให้ดึงบริบทแปลงและดัชนีพืชล่าสุด
6. **Phase 6 — Rubber Pilot Knowledge Base**: เพิ่ม `010_phase6_rubber_kb.sql` (ยางพารา `RRIM 600`, `RRIT 251`, `PB 235`, ปาล์มน้ำมัน `สุราษฎร์ธานี 2`, โรคยางภาคใต้, `crops` 2 รายการ) + แสดงกราฟ Recharts `growth_metrics` ใน `VarietyInfoCard` และคู่มืออ่านค่า NDVI/NDMI ใน `/library`
7. **Phase 7–8 — Admin Satellite Monitor & Docs Sync**: อัปเกรด `AdminSatelliteMonitorPanel` แสดงข้อมูลจริงจาก `get_admin_satellite_overview()`, ปรับปรุงชุดเอกสารหลักและข้อมูลหน้า `/docs` ให้ตรงระบบล่าสุด

---

## 12.4 การอัปเกรดความแม่นยำระดับแปลงและการเชื่อมโยงข้ามโมดูล (2026-12-27)
1. **GIS Parcel Precision (`PlotBoundaryEditor` & `leafletHelpers.ts`)**: เพิ่มชั้นข้อมูล Hybrid Labels (`World_Transportation` + `World_Boundaries_and_Places`) บนภาพดาวเทียม, โหมดเป้าเล็ง `+` กลางจอ, โหมดเดินปัก GPS จากมือถือ (`watchPosition`), นำเข้าไฟล์ `.kml`/`.geojson`/พิกัด Google Maps หลายจุด (`parseBoundaryImport`), และปุ่มโหลดสวนตัวอย่างภาคใต้ 3 แห่ง (ท่าชนะ, ฉวาง, คอหงส์)
2. **แผนที่สุขภาพแปลง (`PlotOverviewMap` & `HomePage`)**: แสดงขอบเขตแปลงแยกสีตามระดับ GeoAI/NDVI พร้อม Legend และชั้นจำลองโซน NDVI (`Demo Grid`), การ์ดแจ้งเตือน GeoAI เร่งด่วนบนหน้าแรก, และป้าย NDVI/สถานะบน `GardenCard`
3. **การเชื่อมโยงแปลง GIS ข้ามโมดูล**:
   - `CalculatorPage` และ `PlannerPage` เลือกดึงขนาดพื้นที่/จำนวนต้นจากแปลง GIS ของตนเอง หรือรับค่าจากหน้า `GardenDetailPage` ผ่าน Query String
   - `LedgerPage` รองรับการผูก/กรองรายรับ-รายจ่ายรายแปลง (`garden_id`) ทั้งแบบกรอกเองและผ่านระบบเสียง พร้อมทางลัดจาก `GardenDetailPage`
   - `PlotAnalysisSection` เพิ่มปุ่มส่งบริบทแปลงไปยัง `/chat`, คัดลอกรายงาน, และพิมพ์รายงาน
4. **Code Splitting (`src/App.tsx`)**: แยก lazy-load หน้าย่อยทั้งหมดเพื่อลดขนาด Bundle เริ่มต้นบนมือถือ

---

## 12.5 การปรับปรุงตาม Technical Review: GeoAI Quality, Baseline & Security (`012`)
1. **Security & Private Storage (`012_technical_review_geoai_quality.sql`, `src/lib/storageUrl.ts`)**:
   - กำหนด `REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated` ให้ RPC อนุมัติทั้งหมดใน `006`
   - ปรับ `case-photos` และ `garden-photos` เป็น Private Buckets (`public = false`) พร้อม Policy อ่าน/เขียนเฉพาะเจ้าของหรือ Admin และใช้ Signed URL + `storage://` reference ฝั่ง Frontend
2. **Satellite Provenance & Band Resolution (`satellite-sync`, `PlotAnalysisSection`)**:
   - บันทึกและแสดง Scene ID, `processing_version`, ความละเอียดแบนด์ (`NDVI: B08/B04 10m`, `NDMI: B08 10m + B11 20m resampled -> ~10m`), SCL masked classes (`[1,3,8,9,10]`), และตัวบ่งชี้ความเพียงพอของพิกเซล (`>= 40%`)
3. **Context-Aware Plot Baseline & Multi-Pass Confirmation (`src/lib/geoai.ts`, `geoai-analyze`)**:
   - ใช้ Median จากรอบปลอดเมฆของแปลงเดียวกัน (แยก `same_plot_same_season`, `same_plot_history`, `crop_phase_default`) + Multi-pass persistence (`>= 2` รอบ) ลด False Alarm
   - ไม่เหมารวมช่วงผลัดใบ (ม.ค.–มี.ค.) เป็นปกติหาก `SD >= 0.14` และค่าลดลงแรง พร้อมข้อความกำกับชัดว่า GeoAI ใช้จัดลำดับความสำคัญที่ควรติดตาม ไม่ใช่คำวินิจฉัยโรค
4. **Structured Field Observation QC & Admin Quality Analytics (`PlotAnalysisSection`, `AdminSatelliteMonitorPanel`)**:
   - ฟอร์มภาคสนามรองรับหมวดหมู่มาตรฐาน 5 แบบ, ระบุจุดย่อย, แนบภาพจุดตรวจ, และแสดงสถานะ `review_status`
   - Admin แยกแดชบอร์ด **Platform Analytics** ออกจาก **GeoAI Quality Analytics** และมีคิวตรวจอนุมัติ Ground Truth (`review_field_observation()`) ก่อนนำไปคำนวณ Precision จริง
5. **Automated Test Suite (`tests/*.test.ts`, `npm test`)**:
   - เพิ่มการทดสอบอัตโนมัติด้วย `node --test` ครอบคลุม `calc`, `geo`, `geolocation`, `storageUrl`, `geoai`, และ Security/RLS Contract (14 กรณี)
6. **Doc-Code Consistency (`plants`)**: ยืนยันตามโค้ดและ SQL จริงว่าฐานข้อมูลคลังความรู้ใช้พืช 4 ชนิด (`ยางพารา`, `ปาล์มน้ำมัน`, `ทุเรียน`, `มะม่วง`) และอัปเดตสถานะ `011` กับ `012` ให้ตรงกัน

---

## 12.6 Phase 0.5 — UI/UX Refinement, Navigation & Centralized Overlay Management
1. **Centralized Overlay Manager (`src/lib/overlayState.ts`, `src/components/overlay/OverlayManager.tsx`)**:
   - ใช้หลัก Single Active Overlay คุม Modal, Drawer, Mobile Bottom Sheet, Lightbox และ Dialog ผ่านศูนย์กลางเดียว
   - จัดการ Browser History (`popstate`) อย่างปลอดภัย: กด Back เพื่อปิด Overlay, กด Forward ไม่เปิดซ้ำ (ghost state cleared), ปิดอัตโนมัติเมื่อเปลี่ยน Route, จับ Escape รวมศูนย์, คืน Focus ให้ปุ่ม Trigger เดิม และ Lock Body Scroll แบบมี Cleanup เสมอ
2. **Standard Floating Windows & Z-Index Scale (`src/components/ui/FloatingWindow.tsx`, `src/styles/index.css`)**:
   - ออกแบบ `FloatingModal`, `FloatingDrawer`, `MobileBottomSheet` (รองรับปัดลงปิดบนมือถือ) และ `ConfirmDialog` ด้วยระดับ Z-index เหนือ Leaflet Map Panes (`1100–1500`)
   - ปรับ `BackButton` ให้ประสานงานกับ `OverlayManager` และใช้ `ConfirmDialog` แทนกล่องยืนยันแยก
3. **Navigation Restructure (Desktop & Mobile & Admin)**:
   - `UserLayout` เพิ่ม Desktop Collapsible Sidebar ทางซ้ายแสดงเมนูหลัก + ปุ่มเปิด Drawer เครื่องมือทั้งหมด และซ่อน `BottomNav` บนหน้าจอกว้าง (`lg:`)
   - `BottomNav` บนมือถือเปลี่ยนปุ่ม `"เพิ่มเติม"` ให้เปิด `QuickMenuOverlay` (`MobileBottomSheet`) โดยคง Route `/more` ไว้
   - `AdminLayout` เพิ่ม Collapsible Sidebar พร้อมจัดกลุ่มเมนู (`Analytics`, `Management`, `Satellite & GeoAI`, `System`)
4. **GIS Contextual Tool Panel & Visual Cleanup (`PlotAnalysisPage`, `GardenDetailPage`, `ApprovalDetailModal`, `DocsPage`, `LedgerPage`, `CropPicker`, `PlotBoundaryEditor`)**:
   - รวมเครื่องมือแผนที่ (`Basemap`, `Labels`, `Demo Grid`) และทางลัดแปลงใน `PlotAnalysisPage` ไว้ใน `Contextual Tool Drawer` แทนการวางปุ่มเรียงรกใต้แผนที่
   - รวมศูนย์ Modals/Lightbox/Voice Dialog/CropPicker ให้รองรับ Escape, Backdrop click และ Scroll Lock สม่ำเสมอทั้งหมด
5. **Automated Overlay Tests (`tests/overlay.test.ts`)**: เพิ่ม 12 Test Cases ทดสอบการเปิด/ปิดซ้ำ, Back/Forward, Route Change, Escape/Backdrop, Mobile Bottom Sheet และ Z-index contract

---

## 12.7 การปรับปรุงเสถียรภาพดาวเทียม CDSE จริง และตัดระบบแจ้งเตือนภายนอก
1. **ตัดระบบแจ้งเตือน LINE / SMS และตัวทดสอบแจ้งเตือนจำลอง (`/settings`)**: นำช่องเลือก `notify_channel` และการ์ด `"ตัวอย่างแจ้งเตือน LINE / SMS"` ออกจาก `SettingsPage.tsx` และ `settings/api.ts` เพื่อลดภาระค่าใช้จ่ายและคงเฉพาะการแจ้งเตือนในแอป (ไม่ลบคอลัมน์/ตารางฐานข้อมูลเดิม)
2. **รองรับ Copernicus CDSE เต็มรูปแบบ (`satellite-sync`, `geoai-analyze`, `satellite/api.ts`)**:
   - เพิ่ม `timeRange` ใน Process API (`EVALSCRIPT_PREVIEW_PNG`) เพื่อให้ดึงภาพพรีวิว NDVI PNG จริงร่วมกับ Statistical API ได้
   - Trim ช่องว่างออกจาก `CDSE_CLIENT_ID` / `CDSE_CLIENT_SECRET`, แจ้ง Error ภาษาไทยชัดเจนหาก CDSE Auth (`401`) ไม่ผ่าน, และคัดแยกแถว `source_mode = 'cdse'` ออกจากข้อมูล `demo_synthetic` เดิมโดยอัตโนมัติ
   - เพิ่มการรีเฟรช Session token อัตโนมัติเมื่อ `401`, ปุ่ม `"ลองใหม่"` + `"ทดลองโหมดสาธิต"`, และ `RouteErrorBoundary` ช่วยล้างแคช PWA เมื่อ Chunk เปลี่ยนหลัง Deploy

---

## 12.8 การปรับปรุงตาม System Audit (P0 + P1 + P2)
1. **P0 ความเสถียร ความปลอดภัย และความถูกต้องของข้อมูล**:
   - รวมศูนย์ `getFreshAccessToken` / `fetchEdgeWithAuth` (`src/lib/supabase.ts`) เพื่ออัปเดต Session อัตโนมัติเมื่อ JWT หมดอายุในโมดูล `chat`, `diagnose`, `parse-ledger`, `satellite`
   - รวมศูนย์ `getBangkokDateString()` (`src/lib/date.ts`) ป้องกันวันที่คลาดเคลื่อนตามเขตเวลา UTC หลังเที่ยงคืน
   - รองรับ `?crop=` ร่วมกับ `?areaRai=` ใน `CalculatorPage.tsx`, เพิ่มการจับคู่ไม้ผลใน `inferCropTypeFromPlantName()` และเพิ่มหน้าต่างยืนยันก่อนลบ (`ConfirmDialog`) ใน `AdminPage.tsx`
2. **P1 โมเดล AI, Admin ภาษาไทย และหน้าจอมือถือ**:
   - ปรับค่าคงที่ `GEMINI_MODEL = 'gemini-2.5-flash'` ใน `chat`, `diagnose`, `parse-ledger`, `geoai-analyze` พร้อม `console.time` และตรวจ `API_KEY_INVALID` ใน `geoai-analyze`
   - แปลสถานะและการเชื่อมโยงป้ายภาษาไทยครบใน `AdminSatelliteMonitorPanel.tsx`, `AdminAnalyticsPanel.tsx`, `AdminHealthPanel.tsx` และแก้ปัญหาข้อความถูกตัดคำบนจอมือถือ 390px ใน `HomePage.tsx` และ `UserLayout.tsx`
3. **P2 ความสะอาดของโค้ด เอกสาร และชุดทดสอบ**:
   - แยก Context definitions (`themeContextDef.ts`, `authContextDef.ts`, `useOverlay.ts`) และกำจัดการตั้ง state ใน `useEffect` (`AuthContext.tsx`, `SettingsPage.tsx`) จน `oxlint` เหลือ 0 warnings / 0 errors
   - รวมเมนูใน `MorePage.tsx` ให้ใช้ข้อมูลจาก `navigationConfig.ts` และบันทึกสถานะรวมไว้ใน `PROJECT_STATE.md` พร้อมชุดทดสอบ `tests/audit-fixes.test.ts`

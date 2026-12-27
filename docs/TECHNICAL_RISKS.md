# รายงานการประเมินความเสี่ยงทางเทคนิค (TECHNICAL RISKS)

> **สถานะเอกสาร:** Phase 0 — System Audit  
> **ขอบเขต:** ประเมินความเสี่ยงจริงจากโค้ด, สถาปัตยกรรม Supabase/Vercel, ข้อจำกัดแหล่งข้อมูลดาวเทียม, สภาพภูมิอากาศภาคใต้ของไทย และความปลอดภัยก่อนเข้าสู่ Phase 1

---

## 1. ตารางสรุปความเสี่ยงทางเทคนิค (Risk Register)

| รหัส | ความเสี่ยง | ระดับ | แหล่งที่มา / ข้อเท็จจริงที่พบในระบบปัจจุบัน | แนวทางป้องกันและลดผลกระทบ |
| :-: | :--- | :---: | :--- | :--- |
| **R-01** | **ข้อจำกัดทรัพยากร Edge Function ของ Supabase Free Plan** | **สูงมาก** | Supabase Free Plan จำกัด Edge Function ที่ **RAM 256 MB / CPU 2 วินาทีต่อคำขอ (wall-clock 150 วินาที)** | ห้ามดาวน์โหลดไฟล์ GeoTIFF ดิบหลายแบนด์ (100+ MB) มาตัด polygon ใน Deno แต่ให้ใช้ **Server-side Processing API** (เช่น CDSE Statistical / Process API) ส่งคืนเฉพาะ JSON สถิติ และภาพพรีวิวขนาดเล็ก (`<= 512px PNG`) |
| **R-02** | **เมฆปกคลุมและฤดูมรสุมภาคใต้ของไทย (Sentinel-2 Optical Gap)** | **สูง** | ดาวเทียม Sentinel-2 ใช้แสงช่วงคลื่น Optical ไม่สามารถทะลุเมฆฝนภาคใต้ได้ (โดยเฉพาะช่วง พ.ค.–ม.ค.) และสายพันธุ์ยางพารามีช่วง **ผลัดใบ (Deciduous/Wintering ประมาณ ม.ค.–มี.ค.)** ที่ทำให้ค่า NDVI ลดลงตามธรรมชาติ | (1) บังคับใช้ **Scene Classification Layer (`SCL`)** กรองเมฆ/เงาเมฆออกก่อนคำนวณค่าเฉลี่ยเสมอ (2) แสดงค่า **Cloud Cover %** และความน่าเชื่อถือกำกับทุกครั้ง (3) แยก "ผลัดใบตามฤดูกาล" ออกจากความผิดปกติของต้นยางพาราใน Rule Engine และเปรียบเทียบกับข้อมูลฝนจาก Open-Meteo |
| **R-03** | **ข้อจำกัดเชิงพาณิชย์และโควตาของแหล่งข้อมูลดาวเทียม (CDSE vs GEE vs AWS STAC)** | **สูง** | Google Earth Engine (GEE) ระดับฟรีห้ามใช้งานเชิงพาณิชย์ (จำกัดเฉพาะ Non-commercial/Research) ส่วน AWS STAC COGs ฟรี metadata แต่ต้องสร้าง Compute server ตัด/อ่าน Raster เองและอาจมีค่า Egress | เลือก **Copernicus Data Space Ecosystem (CDSE)** เป็นหลัก: ให้โควตาฟรี **10,000 Processing Units/เดือน**, อนุญาตใช้งานเชิงพาณิชย์ได้ภายใต้เครดิต Copernicus, มี Statistical & Process API สำเร็จรูป และเก็บ Cache ผลวิเคราะห์ลง DB เพื่อไม่เรียกซ้ำ |
| **R-04** | **ช่องโหว่การยืนยันตัวตนและการจำกัดความถี่ใน Edge Functions** | **สูง** | `supabase/functions/chat/index.ts` และ `diagnose/index.ts` **ไม่มี** การตรวจ `auth.getUser()` ในโค้ด (ต่างจาก `parse-ledger/index.ts`) ทำให้ผู้ที่ถือ Anon Key สามารถผ่าน Gateway `verify_jwt` เข้าไปใช้โควตา `GEMINI_API_KEY` ได้; อีกทั้ง `rateLimitMap` ใน `parse-ledger` อยู่ในหน่วยความจำชั่วคราวซึ่งรีเซ็ตทุกครั้งที่ Worker cold-start | บังคับ `supabase.auth.getUser()` ใน Edge Function ทุกตัว (เฉพาะผู้ใช้ล็อกอิน) และย้ายการควบคุม Rate Limit / Quota ไปบันทึกลงตาราง PostgreSQL (เช่น `analysis_jobs` / `ai_usage_logs`) |
| **R-05** | **ตาราง `gardens` ยังไม่มีข้อมูลเชิงพื้นที่จริงและยังไม่มี `postgis`** | **สูง** | `001_init.sql` เปิดเฉพาะ `pgcrypto`; ตาราง `gardens` มี `lat`, `lon`, `area_rai` แต่ `createGarden` / `updateGarden` (`src/features/garden/api.ts:167-206`) **ไม่บันทึกค่าเหล่านั้น** และไม่มีขอบเขต Polygon | เปิดใช้งาน `postgis` ใน schema `extensions` ผ่าน migration ใหม่, เพิ่มตาราง/คอลัมน์ขอบเขต GeoJSON/Geometry, และคงการอ่านข้อมูลเดิมของ `gardens` แบบ backward-compatible |
| **R-06** | **ตาราง `usage_stats` เปิดรับ Insert สาธารณะและไม่มีการเก็บข้อมูลจริง** | **กลาง-สูง** | `001_init.sql:222` กำหนด `create policy "insert_stats" on usage_stats for insert with check (true);` (ใครก็ insert ข้อมูลขยะได้), และทั้งโปรเจกต์ `src/` มี **0 queries** เข้าตารางนี้ | แก้นโยบายเป็นรับ Insert เฉพาะผู้มี `auth.uid()` หรือผ่าน Edge Function / RPC ที่ตรวจสอบสิทธิ์, เพิ่ม Event Schema ที่ไม่เก็บ PII, และสร้าง Index สำหรับ Dashboard แอดมิน |
| **R-07** | **ความเสี่ยงในการถอดโมดูล `plantdoctor` กระทบระบบ Admin `006`** | **กลาง-สูง** | `006_admin_approvals.sql` (`get_admin_approval_queue`, `process_approval`) และ `useAdmin.ts` ผูกกับ `diagnosis_cases`, `kb_approved` และ `case-photos` | ใช้แนวทาง **Soft Deprecation**: ถอด `/doctor` จาก `BottomNav` และ `HomePage` ก่อน **ห้าม DROP ตาราง `diagnosis_cases` ทันที** จนกว่าจะปรับคิวแอดมินเป็นคิวชุดใหม่เรียบร้อย |
| **R-08** | **Database & CLI Sync Drift + Supabase Free Plan Limits** | **กลาง** | `supabase migration list --linked` แสดง `remote=""` สำหรับ `001`–`006` (รันมือใน SQL Editor); Free Plan จำกัด DB **500 MB**, Storage **1 GB**, และ **หยุดทำงานอัตโนมัติ (Auto-pause) เมื่อไม่มีการใช้งาน 7 วัน** | (1) บันทึก migration history ให้ตรงกันหรือรัน migration ใหม่อย่างเป็นระบบและ idempotent (2) เก็บเฉพาะ Metadata/Time-series JSON และภาพ Thumbnail PNG ขนาดเล็กใน Storage (ไม่เก็บ GeoTIFF ใหญ่ใน DB/Storage) (3) จัดทำ Runbook แจ้งเตือนเรื่อง Auto-pause |
| **R-09** | **Storage Buckets เป็นสาธารณะทั้งหมด + Typo Bucket** | **กลาง** | `garden-photos` (`003`) และ `case-photos` (`004`) เปิดอ่านสาธารณะ; พบ bucket `ase-photos/` ค้างในระบบ | สำหรับภาพ Raster ดาวเทียมและขอบเขตแปลงในอนาคตให้เก็บใน Private Bucket หรือบังคับ RLS/Signed URL และลบ bucket `ase-photos/` ที่สร้างพลาดออกในเฟสทำความสะอาด |
| **R-10** | **ขนาด Bundle ฝั่ง Frontend ค่อนข้างใหญ่** | **กลาง** | ผล `npm run build`: `index-DYuLruLI.js` `1,003.31 kB`, `elk` `1,489.56 kB`, `mermaid` >1.3 MB, PWA precache `83 entries (6249.04 KiB)` | ใช้ Dynamic Import (`React.lazy`) แยกหน้า `/docs` (Mermaid) และ `Leaflet` / `AdminWorkspace` ออกจาก Main Bundle เพื่อไม่ให้ผู้ใช้มือถือต้องโหลดหลายเมกะไบต์ตั้งแต่เข้าหน้าแรก |

---

## 2. การเปรียบเทียบแหล่งข้อมูลดาวเทียมเชิงลึก (Satellite Data Source Decision Matrix)

เพื่อให้สอดคล้องกับเป้าหมายที่ต้องการความเสถียร ใช้งานได้จริงบนสถาปัตยกรรม Vercel + Supabase และปลอดภัยต่อการต่อยอดเชิงพาณิชย์:

| เกณฑ์เปรียบเทียบ | Copernicus CDSE (Sentinel Hub API) ⭐ **แนะนำ** | Google Earth Engine (GEE) | AWS Earth Search (STAC + COGs) |
| :--- | :--- | :--- | :--- |
| **โควตาฟรี** | **10,000 Processing Units (PUs)/เดือน**, 50,000 requests/เดือน, ดาวน์โหลด 12 TB/30 วัน | Community 150 EECU-hrs/เดือน, Contributor 1,000 EECU-hrs/เดือน | ค้นหา STAC ฟรี; อ่านไฟล์ COG บน S3 ฟรี metadata |
| **สิทธิ์ใช้งานเชิงพาณิชย์ / Production** | **อนุญาต** ในระดับผลิตภัณฑ์/บริการ โดยต้องระบุเครดิต Copernicus | **ห้ามใช้เชิงพาณิชย์** ในระดับฟรี (ต้องจ่าย ~\$500+/เดือน หรือ GCP PAYG Commercial Plan) | **อนุญาต** แต่อาจเกิดค่า AWS S3 Cross-region Data Transfer |
| **ความเข้ากันได้กับ Supabase Edge Function (256MB / 2s CPU)** | **สูงมาก** — CDSE ประมวลผล NDVI/NDMI/SCL บนเซิร์ฟเวอร์ของ CDSE แล้วส่งกลับมาเฉพาะ JSON (~2–10 KB) หรือ PNG พรีวิว | **ปานกลาง-ต่ำ** — ต้องจัดการ GCP Service Account JWT OAuth และปรับปรุงสิทธิ์โปรเจกต์ GCP ตลอด | **ต่ำบน Free Plan** — ต้องเขียน Rust/Python/GDAL server แยกต่างหากเพื่ออ่าน Windowed TIFF และ Mask เมฆ (เกินกำลัง Deno 256MB) |
| **ความสามารถที่รองรับ Sentinel-2 L2A** | Band `B04` (Red), `B08` (NIR), `B11` (SWIR1) สำหรับ NDVI/NDMI + Band `SCL` สำหรับ Cloud Mask | รองรับครบทุกช่วงคลื่นและ Sentinel-1 SAR | รองรับไฟล์ GeoTIFF ทุก Band แต่ต้องประมวลผลเอง |
| **ข้อสรุปสำหรับ Smart Farm** | **เหมาะที่สุดสำหรับ Phase 1–5** (เริ่มใช้งานได้ทันทีผ่าน Edge Function + Cache ใน Postgres) | เหมาะเป็นแหล่งวิจัย/Backtesting ภายหลังหากมีงบประมาณ Commercial | เหมาะเป็น Architecture สำรองระยะยาวเมื่อย้ายไปรัน Python/TiTiler Worker แยกต่างหาก |

---

## 3. แนวคิดข้อควรระวังในการวิเคราะห์พื้นที่เกษตรภาคใต้ (โดยเฉพาะยางพารา)

1. **ความแตกต่างของยางพาราแต่ละช่วงอายุ:**
   - **ยางเล็ก (0–3 ปี):** ทรงพุ่มยังไม่ปิดเต็มพื้นที่ -> ค่า NDVI จะผสมระหว่างต้นยางกับหญ้า/พืชคลุมดินระหว่างแถว ทำให้ค่า NDVI แกว่งตามการตัดหญ้ามากกว่าสุขภาพต้นจริง
   - **ยางโตพร้อมกรีด (7+ ปี):** เรือนยอดปิดแน่น -> ค่า NDVI ปกติสูง (`~0.65–0.85` ขึ้นกับความสมบูรณ์), การเปลี่ยนแปลงแบบฉับพลันหรือลดลงเฉพาะจุด (`Anomaly Patch`) มีความหมายทางเกษตรสูงกว่า
   - **ช่วงผลัดใบ (Wintering Season ภาคใต้):** ค่า NDVI ลดลงทั้งพื้นที่อย่างพร้อมเพรียงกัน -> GeoAI **ต้องเทียบกับค่าเฉลี่ยฤดูกาล / ช่วงเดือนเดียวกัน** เพื่อไม่ให้แจ้งเตือนผิดพลาดว่าสวนทั้งตำบลเกิดโรค
2. **ความสำคัญของ GeoAI แบบ Rule + Statistics ก่อน LLM:**
   - ห้ามส่งภาพแผนที่หรือพิกัดดิบให้ Gemini เดาค่า NDVI หรือวินิจฉัยโรคเองเด็ดขาด
   - ต้องคำนวณตัวเลขจาก Spectral Bands ที่ผ่าน Cloud Mask แล้วเก็บเป็นประวัติ Time-series ก่อน จากนั้นจึงส่งเฉพาะ "ชุดตัวเลขสรุป, แนวโน้มเทียบช่วงก่อนหน้า, Z-score, ข้อมูลฝนและประวัติแปลง" ให้ Gemini ช่วยเรียบเรียงเป็นคำแนะนำภาษาไทยสำหรับเกษตรกร

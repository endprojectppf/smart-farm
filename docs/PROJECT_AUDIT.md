# รายงานการสำรวจโปรเจกต์ปัจจุบัน (PROJECT AUDIT)

> **สถานะเอกสาร:** Phase 0 — System Audit (อ่านและสำรวจอย่างเดียว ไม่มีการแก้ไขโค้ด แพ็กเกจ หรือฐานข้อมูล)  
> **เป้าหมาย:** ประเมินสภาพจริงของคลังโค้ด `smart-farm` เพื่อวางรากฐานการยกระดับสู่ **Smart Farm Intelligence Platform (Satellite + GIS + GeoAI สำหรับเกษตรกรรมภาคใต้ — พืชนำร่อง: ยางพารา)**

---

## 1. บทสรุปผู้บริหาร (Executive Summary)

โปรเจกต์ `smart-farm` ในปัจจุบันเป็นเว็บแอปพลิเคชันแบบ **Progressive Web App (PWA) ภาษาไทยแบบ Mobile-first** พัฒนาด้วย React 19 + TypeScript + Vite 8 + Tailwind CSS 4 และเชื่อมต่อ Backend ผ่าน Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions) พร้อม Deploy อยู่บน Vercel (`smart-farm-theta-azure.vercel.app`)

โครงสร้างพื้นฐานสำคัญที่มีอยู่แล้วและสามารถต่อยอดได้ทันที ได้แก่:
- ระบบยืนยันตัวตนและสิทธิ์ (`AuthContext`, `RequireAuth`, `RequireAdmin`, `profiles.role`, helper `is_admin()`)
- สถาปัตยกรรม Feature Modules 12 โมดูลที่แยกสัดส่วนชัดเจน (`api.ts`, `types.ts`, `hooks/`, `components/`)
- ระบบฐานข้อมูล PostgreSQL พร้อม Row Level Security (RLS) และคิวงานอนุมัติของแอดมินพร้อม Audit Log (`006_admin_approvals.sql`)
- Supabase Edge Functions สำหรับเรียกใช้ Gemini AI (`chat`, `diagnose`, `parse-ledger`)

อย่างไรก็ตาม เมื่อเทียบกับวิสัยทัศน์ **Smart Farm Intelligence Platform (Satellite + GIS + GeoAI)** ระบบปัจจุบันยัง **ขาดโครงสร้างหลักด้าน GIS และข้อมูลดาวเทียมโดยสิ้นเชิง** ยังไม่มีการติดตั้งไลบรารีแผนที่ (เช่น Leaflet / MapLibre) ยังไม่ได้เปิดใช้งานส่วนขยาย `postgis` ใน PostgreSQL ข้อมูลพิกัด/ขนาดแปลงใน `gardens` ยังไม่ได้รับการบันทึกจากหน้าฟอร์ม และยังไม่มีการเก็บสถิติการใช้งานจริง (`usage_stats` มีตารางแต่ไม่มีการบันทึก event)

---

## 2. เทคโนโลยีและเวอร์ชันจริงในโปรเจกต์

ตรวจสอบจาก `package.json`, `vite.config.ts`, `tsconfig.app.json`, `.oxlintrc.json` และ `vercel.json`:

| หมวดหมู่ | แพ็กเกจ / เครื่องมือ | เวอร์ชันที่ระบุ | หมายเหตุจากการตรวจสอบจริง |
| :--- | :--- | :--- | :--- |
| **UI Framework** | `react`, `react-dom` | `^19.3.1` | ใช้งาน React 19 พร้อม `StrictMode` |
| **Language** | `typescript` | `~7.0.2` | เปิด `strict: true`, `noUnusedLocals`, `noUnusedParameters` (`tsconfig.app.json`) |
| **Bundler & Dev** | `vite`, `@vitejs/plugin-react` | `^8.4.3`, `^6.0.1` | รันบน `dist/` มี chunk ขนาดใหญ่จาก Mermaid/ELK |
| **Routing** | `react-router-dom` | `^7.18.8` | ใช้ `BrowserRouter` และ `<Routes>` ใน `src/App.tsx` |
| **Server State** | `@tanstack/react-query` | `^5.108.7` | กำหนด `staleTime: 5 นาที`, `retry: 1` (`src/App.tsx`) |
| **Backend & DB SDK** | `@supabase/supabase-js` | `^2.120.1` | Fallback เป็น Demo Mode เมื่อไม่มี `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` |
| **Styling** | `tailwindcss`, `@tailwindcss/vite` | `^4.3.5` | ใช้ Tailwind v4 + Dark Mode + Font Scale (`ThemeContext.tsx`) |
| **Icons & Charts** | `lucide-react`, `recharts` | `^1.93.0`, `^3.11.3` | มี `recharts` ติดตั้งแล้ว (ปัจจุบันยังไม่ค่อยถูกใช้งานเต็มที่ เช่น `growth_metrics` ยังไม่แสดงกราฟ) |
| **Diagrams (Docs)** | `mermaid` | `^12.4.1` | ใช้เฉพาะในหน้า `/docs` แต่ทำให้ build สร้าง chunk `elk` ~1.49 MB และ `mermaid` >1.3 MB |
| **PWA** | `vite-plugin-pwa` | `^2.0.0` | `registerType: 'autoUpdate'`, Workbox precache 83 entries (~6.25 MiB) |
| **Linter** | `oxlint` | `^1.97.0` | กฎ 116 ข้อ (`.oxlintrc.json`) |
| **Hosting & Runtime** | Vercel (`vercel.json`), `.nvmrc` | Node 22 (`.nvmrc`: `22`) | ตั้งค่า SPA rewrite และห้าม cache `/sw.js` |
| **GIS / Map Library** | **ยังไม่มี** | — | **ไม่มี** `leaflet`, `react-leaflet`, `maplibre-gl` หรือ `@turf/*` ใน `package.json` |

---

## 3. ผลการตรวจสอบการ Compile, Lint และ Build ล่าสุด

ดำเนินการตรวจสอบโดยไม่แก้ไขไฟล์ใด ๆ ในวันที่สำรวจ:

| คำสั่ง | ผลลัพธ์ | รายละเอียดที่พบ |
| :--- | :--- | :--- |
| `npx tsc --noEmit` | **ผ่าน (Exit 0)** | ไม่พบ Type Error ในฝั่งแอปพลิเคชัน |
| `npm run lint` (`oxlint`) | **ผ่าน (Exit 0)** | `Found 6 warnings and 0 errors. Finished in 312ms on 95 files with 116 rules` |
| `npm run build` (`tsc -b && vite build`) | **ผ่าน (Exit 0)** | ใช้เวลา `10.16s`–`13.78s` transform `3949 modules`; คำเตือน Vite chunk > 500 kB (`index` 1,003.31 kB, `elk` 1,489.56 kB, `mermaid.core` 669.26 kB, `mermaid-parser.core` 642.35 kB, `cytoscape.esm` 440.91 kB, `katex` 260.58 kB); PWA Workbox precache `83 entries (6249.04 KiB)` |

---

## 4. โครงสร้างโฟลเดอร์จริง (Repository Structure Audit)

### 4.1 ฝั่ง Frontend (`src/`)
- `src/components/layout/` — `AppLayout.tsx`, `BottomNav.tsx`, `ThemeContext.tsx`
- `src/components/mascot/` — `Mascot.tsx` (ปุ่มไอคอนมุมขวาล่างแบบ placeholder)
- `src/components/ui/` — `HomePage.tsx`, `MorePage.tsx`, `BackButton.tsx`, `PlaceholderPage.tsx` (ไม่ถูกใช้งานแล้ว)
- `src/features/` — แยก 12 โมดูล: `admin`, `auth`, `calculator`, `chat`, `docs`, `garden`, `ledger`, `library`, `planner`, `plantdoctor`, `settings`, `weather`
- `src/hooks/` — `useTheme.ts`
- `src/lib/` — `supabase.ts`, `calc.ts`, `weather.ts`
- `src/styles/` — `index.css`
- `src/types/` — `db.ts` (type definitions ครอบคลุม 22 ตารางหลัก)
- `src/assets/` — `hero.png`, `react.svg`, `vite.svg` (ไฟล์ template ของ Vite ที่ไม่ได้ใช้งานในแอป)

### 4.2 ฝั่ง Backend / Supabase (`supabase/`)
- `supabase/migrations/` — 6 ไฟล์:
  1. `001_init.sql`
  2. `002_fix_auth_trigger_search_path.sql`
  3. `003_garden.sql`
  4. `004_storage_case_photos.sql`
  5. `005_crops_calculator.sql`
  6. `006_admin_approvals.sql`
- `supabase/seed/` — `plants.sql` (ข้อมูลตัวอย่างพืช 10 ชนิด + สายพันธุ์ + โรค ตั้ง `verified = false`)
- `supabase/functions/` — 3 Edge Functions (Deno runtime): `chat/index.ts`, `diagnose/index.ts`, `parse-ledger/index.ts`

### 4.3 ความคลาดเคลื่อนระหว่างเอกสารเดิม (`docs/`) กับโค้ดจริง
จากการตรวจโฟลเดอร์ `docs/` พบไฟล์เอกสารเก่าหลายรุ่นปะปนกัน และมีข้อมูลที่ไม่ตรงกับโค้ดปัจจุบัน:
1. **`docs/00-project-audit.md` (ฉบับเก่า)** ยังระบุ `/` เป็น `HomePlaceholder`, ระบุตารางแค่ 20 ตาราง (ขาด `crops` และ `approval_logs`), ยังไม่มี `parse-ledger`, ยังไม่มี `/plantdoctor` alias และยังไม่ระบุระบบ Approval Drawer/Audit Log ของ `006_admin_approvals.sql`
2. **ความคลาดเคลื่อนใน `docs/00-README.md` และ `docs/01-overview.md`:** ระบุว่าหน้าคลังความรู้มีกราฟ `growth_metrics` จากฐานข้อมูลแล้ว แต่ในโค้ดจริง (`src/features/library/api.ts:80`, `VarietyInfoCard.tsx`) ดึง `growth_metrics` มาเพียงเพื่อเก็บใน array **แต่ไม่ได้วาดกราฟ Recharts แสดงผลบนหน้าเว็บ**
3. **ไฟล์เอกสารตกค้าง / พิมพ์ผิดใน `docs/`:** พบไฟล์ชื่อผิดและไฟล์หลุดนอกโฟลเดอร์ ได้แก่ `docs/03-features/graden.md`, `docs/03-features/docs03-featuresauth.md.txt`, `docs/03-features/docs03-featureslibrary.md.txt` รวมถึงเอกสารรุ่นแรก (`01-tech-stack.md`, `06-setup-guide.md`, `07-multi-device.md`) ที่ซ้ำซ้อนกับชุด `01-overview.md`–`13-glossary-faq.md` และ `Smart-Farm-Project-Summary.pdf`

---

## 5. สภาพแวดล้อมการรันงานและบริการภายนอก (Deployment & Integrations)

- **Supabase Linked Project:** เชื่อมต่อ CLI กับโปรเจกต์ `smart-assist` (`kmbhvostubffvuoxegwj`)
  - **Edge Functions บน Remote (ตรวจสอบผ่าน CLI):** `chat` (v12), `diagnose` (v13), `parse-ledger` (v1) สถานะ `ACTIVE` และเปิด `verify_jwt: true` ที่ Gateway
  - **Secrets บน Remote:** พบ `GEMINI_API_KEY` และ system secrets ของ Supabase แล้ว (ไม่เปิดเผยค่า)
  - **Migration Tracking:** `supabase migration list --linked` แสดงคอลัมน์ `Remote` ว่างทั้งหมดสำหรับ `001`–`006` แสดงว่าที่ผ่านมาใช้วิธีรัน SQL ผ่าน Dashboard SQL Editor ด้วยมือ ยังไม่ได้บันทึกในตาราง tracking ของ Supabase CLI
- **External APIs ที่ใช้อยู่ปัจจุบัน:**
  - **Open-Meteo** (`https://api.open-meteo.com/v1/forecast`) — พยากรณ์อากาศ 7 วัน + รายชั่วโมง (ไม่ใช้ API key)
  - **OpenStreetMap Nominatim** (`https://nominatim.openstreetmap.org/reverse`) — แปลงพิกัด GPS เป็นชื่อตำบล/อำเภอ/จังหวัดภาษาไทย พร้อม localStorage cache (`1 ครั้ง/วินาที` rate guard)
  - **Google Gemini REST API (`v1beta`)** — เรียกจาก Edge Functions `chat`, `diagnose`, `parse-ledger` (ไม่มี API key ในโค้ดฝั่ง Frontend)
- **Demo Mode Fallback (`src/lib/supabase.ts`):** เมื่อไม่มีค่า `VITE_SUPABASE_URL` หรือ `VITE_SUPABASE_ANON_KEY` แอปจะเข้าสู่ `"โหมดสาธิต"` แสดง badge ด้านบน (`AppLayout.tsx`) และใช้ข้อมูล/การล็อกอินจำลอง

---

## 6. สรุปช่องว่างเทียบกับวิสัยทัศน์ Smart Farm Intelligence Platform

| องค์ประกอบเป้าหมาย | สิ่งที่มีแล้วในโปรเจกต์เดิม | ช่องว่างที่ต้องพัฒนาใหม่ |
| :--- | :--- | :--- |
| **GIS Farm & Plot Management** | ตาราง `gardens` + `garden_logs`, หน้า CRUD `/garden` | ขาด `postgis`, ขาด GeoJSON/Polygon boundary, ขาดไลบรารีแผนที่ (`Leaflet`), `lat`/`lon`/`area_rai`/`variety_id` ยังไม่ถูกบันทึกจากฟอร์ม |
| **Satellite Data Pipeline** | ไม่มี | ขาดการเชื่อมต่อข้อมูลดาวเทียม Sentinel-2 (เช่น CDSE), Catalog search, Cloud masking (`SCL`), การแคชภาพตัวอย่างและ Time-series |
| **Vegetation Index Analytics** | ตาราง `crops`, `plants`, `varieties`, `recharts` | ขาดโมเดลเก็บและคำนวณ `NDVI`, `NDMI`, ค่าเฉลี่ย-สูงสุด-ต่ำสุด-SD รายแปลง และการเทียบ Baseline ตามฤดูกาล |
| **GeoAI & Anomaly Detection** | Edge Functions + `GEMINI_API_KEY` + ระบบแชต/Prompt | ขาด Engine เชิงสถิติ (Z-score, การเปลี่ยนแปลงข้ามช่วงเวลา, Patch detection) และการแยกหน้าที่ AI ให้อธิบายจากตัวเลขที่ประมวลผลแล้ว |
| **Pilot Crop Knowledge (ยางพาราภาคใต้)** | ระบบคลังความรู้ `plants`, `varieties`, `growth_stages`, `diseases` | ข้อมูลตัวอย่างเน้นพืชผัก/ผลไม้ทั่วไป (`พริก`, `มะนาว`, ฯลฯ), แชต `QUICK_QUESTIONS` ยังเป็นคำถามพริก/มะนาว, ยังไม่มีคลังยางพารา + ดัชนีดาวเทียม |
| **Dual-Workspace UI & Admin Analytics** | `AppLayout` (`max-w-lg`) + `AdminPage` พร้อมคิวอนุมัติ `006` | `AdminPage` ยังอยู่ในกรอบจอมือถือ `max-w-lg`, ขาด Desktop Sidebar, ขาด Dashboard วิเคราะห์การใช้งาน (`usage_stats` ว่าง), Health Check และ Monitoring |

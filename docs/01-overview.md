# 01. ภาพรวมระบบ (Overview)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [1.1 แนวคิดและวัตถุประสงค์](#11-แนวคิดและวัตถุประสงค์)
- [1.2 กลุ่มผู้ใช้งาน](#12-กลุ่มผู้ใช้งาน)
- [1.3 เทคโนโลยีและเวอร์ชัน](#13-เทคโนโลยีและเวอร์ชัน)
- [1.4 ระดับความสมบูรณ์ของฟังก์ชันปัจจุบัน](#14-ระดับความสมบูรณ์ของฟังก์ชันปัจจุบัน)

---

## 1.1 แนวคิดและวัตถุประสงค์
**Smart Farm Intelligence Platform** (พัฒนาต่อยอดจาก *Smart Farm Assistant*) เป็นเว็บแอปพลิเคชันแบบ Progressive Web App (PWA) ภาษาไทย สำหรับติดตามสุขภาพและตรวจจับความผิดปกติของพื้นที่เกษตรด้วย **ข้อมูลดาวเทียม (Sentinel-2) + GIS (`PostGIS` + `Leaflet`) + GeoAI** โดยใช้ **ยางพาราภาคใต้** เป็นพืชนำร่อง:
- จัดการฟาร์มและวาดขอบเขตแปลงเกษตรเชิงพื้นที่ (Polygon GeoJSON + คำนวณพื้นที่ไร่อัตโนมัติ) ใน `/garden`
- ดึงและประมวลผลดัชนีสุขภาพพืช (`NDVI`) และความชื้นทรงพุ่ม (`NDMI`) รายแปลงพร้อมคัดเมฆ (`SCL`) ใน `/analysis` และ `/plots/:plotId/analysis`
- วิเคราะห์ความผิดปกติด้วย Rule & Statistical Engine (`Z-score`, `Delta`, แยกฤดูผลัดใบยางพารา ม.ค.–มี.ค.) ก่อนส่งให้ Gemini สรุปคำอธิบายภาษาไทย พร้อมบันทึกผลยืนยันภาคสนาม
- แยกโครงสร้าง **User Workspace** และ **Admin Workspace** ออกจากกันชัดเจน พร้อม Analytics จริงที่ไม่เก็บ PII และ System Health Monitor
- รักษาเครื่องมือสนับสนุนเกษตรกรครบชุด: คลังความรู้ยางพาราภาคใต้ (`/library`), ผู้ช่วย GeoAI (`/chat`), พยากรณ์อากาศ 7 วัน + GPS (`/weather`), เครื่องคำนวณ (`/calculator`), บัญชีครัวเรือน + ปุ่มพูด (`/ledger`) และวางแผนทำไร่ (`/planner`)

---

## 1.2 กลุ่มผู้ใช้งาน
| กลุ่มผู้ใช้ | บทบาทและขอบเขตการใช้งาน |
|---|---|
| **ผู้เยี่ยมชม (Guest / ยังไม่ล็อกอิน)** | ดูหน้าแรก, ค้นหา/อ่านคลังความรู้พืชภาคใต้ (`/library`) และกราฟการเติบโต, ดูพยากรณ์อากาศ (`/weather`), ใช้เครื่องคำนวณ (`/calculator`), ดูเอกสาร (`/docs`), ปรับธีม/ขนาดตัวอักษร |
| **สมาชิกทั่วไป (`role = 'user'`)** | ใช้งาน User Workspace เต็มรูปแบบ: วาด/จัดการแปลง GIS (`/garden`), วิเคราะห์ดาวเทียม NDVI/NDMI & GeoAI (`/analysis`), ผู้ช่วย GeoAI (`/chat`), บัญชีครัวเรือน + ปุ่มพูด (`/ledger`), วางแผนทำไร่ (`/planner`), ตั้งค่า (`/settings`) — เห็นเฉพาะข้อมูลของตัวเอง (หมายเหตุ: `/doctor` ถูกลดบทบาทแบบ Soft Deprecate) |
| **ผู้ดูแลระบบ (`role = 'admin'`)** | เข้าสู่ **Admin Workspace** (`/admin` พร้อม Desktop Sidebar) เพื่อดูสถิติใช้งานจริง (`DAU`/`WAU`/`MAU`), อนุมัติคลังข้อมูล (`approval_logs`), ติดตามงานดาวเทียม/GeoAI และตรวจสุขภาพระบบ |

---

## 1.3 เทคโนโลยีและเวอร์ชัน
อ้างอิงจาก `package.json`:

| หมวดหมู่ | เทคโนโลยี | เวอร์ชัน | หน้าที่ |
|---|---|---|---|
| **UI Framework** | React + React DOM | `^19.3.1` | สร้างส่วนติดต่อผู้ใช้แบบ Component และ Lazy Loading |
| **ภาษา** | TypeScript (`strict: true`) | `~7.0.2` | ตรวจสอบชนิดข้อมูลทั้ง Frontend และ Schema |
| **Build Tool & PWA** | Vite + `vite-plugin-pwa` | `^8.4.3` / `^2.0.0` | Build รวดเร็ว และรองรับติดตั้งลงมือถือ (PWA) |
| **Routing** | `react-router-dom` | `^7.18.8` | จัดการเส้นทาง User/Admin Workspace และ Route Guards |
| **Server State** | `@tanstack/react-query` | `^5.108.7` | Cache, Loading/Error State และ Realtime Sync |
| **Styling** | Tailwind CSS (`@tailwindcss/vite`) | `^4.3.5` | ออกแบบ Responsive + Dark Mode (`.dark`) + `--font-scale` |
| **GIS & Mapping** | `leaflet` (`@types/leaflet`) + `PostGIS` | `^1.9.x` / Supabase Extension | วาด/แก้ไข Polygon ขอบเขตแปลง, Image Overlay และคำนวณพื้นที่地理 |
| **Charts & Diagrams** | `recharts`, `mermaid` | `^3.11.3`, `^12.4.1` | กราฟ NDVI/NDMI เทียบฝน, กราฟเติบโต (`growth_metrics`) และแผนภาพ `/docs` |
| **Backend & DB** | Supabase (`@supabase/supabase-js`) | `^2.120.1` | Postgres + PostGIS + Auth + Storage + Realtime + Edge Functions |
| **Satellite & Free APIs** | Copernicus CDSE, Open-Meteo, OSM Nominatim | Free Tier | Sentinel-2 L2A (`NDVI`/`NDMI`/`SCL`), พยากรณ์อากาศ/ฝน, Reverse Geocoding |
| **AI Inference** | Google Gemini API (ผ่าน Edge Functions) | `v1beta` | GeoAI Explainer จากสถิติ, แชตบริบทแปลง, แยกบัญชีเสียง (`GEMINI_API_KEY`) |

---

## 1.4 ระดับความสมบูรณ์ของฟังก์ชันปัจจุบัน
- **ใช้งานจริงร่วมกับ Supabase + Edge Functions**: `auth`, `garden` (GIS Polygon + PostGIS), `library` (พืชนำร่องยางพารา + Recharts `growth_metrics`), `satellite`/`geoai` (`/analysis` + `satellite-sync` + `geoai-analyze` รองรับโหมดสาธิตชัดเจนเมื่อยังไม่ตั้ง `CDSE` Secret), `chat` (บริบทแปลง), `ledger` (รวมปุ่มพูด), `planner`, `settings` (ธีม ขนาดตัวอักษร และข้อมูลส่วนตัว), `admin` (Workspace แยก + Analytics + Health)
- **Soft Deprecated (กำลังทยอยปลดระวาง)**: `plantdoctor` (`/doctor`, `/plantdoctor`) ถูกนำออกจาก `BottomNav` และ `HomePage` แล้ว โดยคง Route เดิมไว้ชั่วคราวไม่ให้คิวอนุมัติ `006` เสียหาย
- **โหมดสาธิตที่มีป้ายแจ้งชัดเจน**:
  - หากยังไม่ได้ตั้ง `CDSE_CLIENT_ID` / `CDSE_CLIENT_SECRET` ระบบดาวเทียมมีปุ่ม **โหมดสาธิต (Demo Mode)** ที่ติดป้ายสีเหลืองกำกับทุกจุด
  - ระบบแจ้งเตือน LINE / SMS ใน `/settings` ถูกนำออกจากหน้าจอแล้ว (คงเฉพาะการแจ้งเตือนในแอปตามหน้าใช้งานจริงเพื่อลดงบประมาณค่าส่งภายนอก)

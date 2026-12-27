# รายงานสถานะฟีเจอร์และการจัดประเภทการปรับปรุง (FEATURE STATUS)

> **อ้างอิงหลัก:** `src/features/*`, `src/components/*`, `src/App.tsx`, `src/lib/*`  
> **เกณฑ์การจัดกลุ่ม:** `Keep` (คงไว้ตามเดิม) / `Refactor` (ปรับปรุงต่อยอด) / `Merge` (รวมเข้ากับส่วนอื่น) / `Deprecate` (ลดระดับ/เตรียมเลิกใช้) / `Remove Later` (รอถอดหลังระยะเปลี่ยนผ่าน)

---

## 1. ตารางสรุปสถานะฟีเจอร์ทั้ง 12 โมดูล และองค์ประกอบส่วนกลาง

| โมดูล / องค์ประกอบ | เส้นทางหลัก (`Route`) | สถานะปัจจุบันในโค้ด | แนวทาง (Action) | เหตุผลและทิศทางการปรับปรุงสู่ Platform ใหม่ |
| :--- | :--- | :--- | :---: | :--- |
| **Auth** (`features/auth`) | `/auth` | **สมบูรณ์** (Login, Register, Profile, Guards, Demo fallback) | **Keep** | รักษาโครงสร้าง `AuthContext`, `RequireAuth`, `RequireAdmin` ตามเดิม |
| **Garden -> GIS Plots** (`features/garden`) | `/garden/*` | **ใช้งานได้ระดับบันทึกข้อความ** แต่ยังไม่มีแผนที่, `lat`/`lon`/`area_rai`/`variety_id` ยังไม่ถูกบันทึก | **Refactor (Core)** | ยกระดับเป็น **"จัดการฟาร์มและแปลง GIS"** เพิ่มปักหมุด/วาดขอบเขตแปลง (Polygon), PostGIS, เชื่อมโยงพันธุ์พืช และเปิดทางเข้าหน้าวิเคราะห์ดาวเทียม |
| **Home Dashboard** (`components/ui/HomePage.tsx`) | `/` | **ทางลัด 4 เมนู + เตือนรดน้ำ** (ยังเน้นหมอพืชและลิงก์รวม) | **Refactor (Core)** | เปลี่ยนเป็น **User Intelligence Dashboard** แสดงภาพรวมแปลงบนแผนที่, สรุปดัชนี NDVI/NDMI ล่าสุด, และ Alert ความผิดปกติ |
| **Library -> Rubber KB** (`features/library`) | `/library`, `/library/:id` | **ใช้งานได้** แต่ข้อมูลเน้นพืชทั่วไป (`พริก`, `มะนาว` ฯลฯ), `growth_metrics` ยังไม่วาดกราฟ | **Refactor** | ปรับให้เน้น **พืชนำร่องภาคใต้ (ยางพาราเป็นอันดับ 1)** เพิ่มข้อมูลช่วงผลัดใบและคู่มือตีความ NDVI/NDMI; พิจารณาใช้ `recharts` แสดงกราฟตามสคีมา |
| **Admin Workspace** (`features/admin`) | `/admin` | **คิวอนุมัติ `006` สมบูรณ์** แต่ติดอยู่ในกรอบมือถือ `max-w-lg`, ขาด Analytics และ System Monitor | **Refactor (Core)** | แยกเป็น **Admin Desktop Sidebar Layout**, เพิ่ม **Analytics Dashboard** (เก็บ event จริงไม่หลุด PII), ตรวจสุขภาพระบบ/Edge Function/Satellite Jobs |
| **Chat AI** (`features/chat`) | `/chat` | **SSE Streaming ทำงานได้** แต่ `QUICK_QUESTIONS` เป็นพริก/มะนาว และไม่รู้จักข้อมูลแปลง/NDVI | **Refactor** | เปลี่ยน Context เป็น **ผู้ช่วยอธิบายผล GeoAI และข้อมูลแปลงยางพาราของเกษตรกร** (ดึงข้อมูลจาก `gardens`, ดัชนีดาวเทียม และ `anomaly_events`) |
| **Weather** (`features/weather`) | `/weather` | **สมบูรณ์** (Open-Meteo 7 วัน + GPS + Nominatim TH reverse geocode) | **Keep / Integrate** | คงโมดูลเดิมและนำ API (`src/lib/weather.ts`) มาใช้วิเคราะห์ฝน/ความชื้น/เมฆร่วมกับข้อมูลดาวเทียมระดับแปลง |
| **Calculator** (`features/calculator`) | `/calculator` | **สมบูรณ์** (มี `crops` picker + ปุ๋ย/ต้น/น้ำ) | **Keep** | คงไว้เป็น **Secondary Utility Tool** (ระยะหลังสามารถดึง `area_rai` จากแปลง GIS มาช่วยกรอกได้) |
| **Ledger** (`features/ledger`) | `/ledger` | **สมบูรณ์** (รายรับ-รายจ่าย + บันทึกเสียง AI `parse-ledger`) | **Keep** | คงไว้เป็น **Secondary Utility Tool** และเชื่อม `garden_id` รายแปลงได้ |
| **Planner** (`features/planner`) | `/planner` | **สมบูรณ์** (ประมาณการต้นทุน-รายได้-กำไรสุทธิ) | **Keep** | คงไว้เป็น **Secondary Utility Tool** ใช้ข้อมูลสายพันธุ์ `varieties` ที่มีอยู่ |
| **Settings** (`features/settings`) | `/settings` | **สมบูรณ์** (Theme Dark/Light, Font Scale, แจ้งเตือน) | **Keep** (ปรับลิงก์) | คงการตั้งค่าพื้นฐาน; ย้ายทางเข้า Admin หรือลิงก์ส่วนเสริมให้ชัดเจนขึ้น |
| **Docs** (`features/docs`) | `/docs` | **สมบูรณ์ระดับโครงสร้าง** (10 บท + SVG diagrams) แต่อ้างอิงระบบเก่า | **Refactor (Later)** | ปรับปรุงเนื้อหาในระยะท้ายหลังจากสถาปัตยกรรม Satellite/GIS/GeoAI เสร็จสมบูรณ์ |
| **Plant Doctor** (`features/plantdoctor`) | `/doctor`, `/plantdoctor` | **ใช้งานได้** (แนบรูป + บรรยายอาการ + `diagnose` EF) | **Deprecate -> Remove Later** | ขัดกับทิศทางหลักที่จะมุ่งเน้นวิเคราะห์แปลงเกษตรเชิงพื้นที่จากดาวเทียม/GIS/GeoAI — **ต้องลดบทบาทอย่างเป็นขั้นตอน** |
| **Layout & Navigation** (`AppLayout`, `BottomNav`, `MorePage`) | ทุกหน้า | รวมทุกบทบาทใน `max-w-lg` + 5 ปุ่มที่เน้น `/doctor` | **Refactor (Core)** | แยก `UserWorkspace` กับ `AdminWorkspace` และจัดลำดับเมนูผู้ใช้เป็น Primary (GIS/Satellite/Rubber) / Secondary (Chat) / Utility (More) |
| **Mascot & PlaceholderPage** (`Mascot.tsx`, `PlaceholderPage.tsx`) | มุมล่าง / ไม่ได้ใช้ | `Mascot` เป็น placeholder; `PlaceholderPage` ไม่ถูกเรียกใช้ | **Remove Later** | ถอด `Mascot` ออกเมื่อวางแผนที่เต็มจอ และลบไฟล์ `PlaceholderPage` / starter assets ที่ไม่ได้ใช้ |

---

## 2. การวิเคราะห์ผลกระทบจากการลดบทบาท (Deprecation Analysis): โมดูล `plantdoctor`

เนื่องจากทิศทางใหม่ต้องการไม่ให้ฟีเจอร์ถ่ายภาพโรคใบ (`หมอพืช AI`) เป็นตัวชูโรงแทนระบบดาวเทียมและ GIS แต่จากการสำรวจโค้ดจริงพบจุดพึ่งพา (Dependencies) ที่ **ห้ามลบทิ้งทันที** ดังนี้:

1. **จุดแสดงผลฝั่ง UI:**
   - `src/components/layout/BottomNav.tsx:7` มีปุ่มแท็บตรงกลาง `{ to: '/doctor', label: 'หมอพืช' }`
   - `src/components/ui/HomePage.tsx:26` มีการ์ดลัด `{ to: '/doctor', label: 'หมอพืช AI' }`
2. **จุดพึ่งพาระบบ Admin (`006_admin_approvals.sql` และ `features/admin/`):**
   - RPC `get_admin_approval_queue()` ดึงข้อมูลจาก `public.diagnosis_cases` เป็น 1 ใน 3 ประเภทรายการ (`variety`, `disease`, `diagnosis_case`)
   - RPC `process_approval()` อัปเดต `public.diagnosis_cases` และเขียนเข้า `public.kb_approved` เมื่อแอดมินอนุมัติ
   - `useAdmin.ts:36` เปิด Realtime subscription ฟัง `diagnosis_cases`
   - `AdminPage` / `ApprovalQueueTable` / `ApprovalDetailModal` แสดงตัวกรองและป้าย `เคสหมอพืช AI` (`APPROVAL_TYPE_LABELS` ใน `src/features/admin/types.ts:35`)
3. **ฐานข้อมูลและ Storage ที่เชื่อมโยง:**
   - ตาราง `diagnosis_cases`, `case_followups`, `kb_approved` และ Storage bucket `case-photos` รวมถึง Edge Function `diagnose` (v13)

**ข้อสรุปเชิงปฏิบัติ (Soft Deprecation Strategy):**
- **ระยะสั้น (Phase 1):** ถอดลิงก์ `/doctor` ออกจาก `BottomNav.tsx` และ `HomePage.tsx` (ใส่หน้าแจ้งสถานะ/redirect อ่อน ๆ หรือย้ายเข้าเมนูสำรองชั่วคราว) **โดยยังไม่ลบตาราง `diagnosis_cases` และยังไม่ลบ `006_admin_approvals.sql`** เพื่อไม่ให้หน้า Admin คิวอนุมัติพัง
- **ระยะกลาง–ยาว (หลัง Phase 5–6):** เมื่อปรับ Admin Approval ให้รองรับรายการ GeoAI / Farm Plots แล้ว จึงออก migration ใหม่เพื่อถอดหรือปิดเคสเก่าและปลด Edge Function `diagnose`

---

## 3. จุดแข็งที่ควรอนุรักษ์จากระบบเดิม (Reusable Assets)

จากการสำรวจโค้ดจริง พบส่วนประกอบคุณภาพสูงที่นำไปต่อยอดได้ทันที:
1. **`BackButton` (`src/components/ui/BackButton.tsx`):** รองรับ `hasUnsavedChanges`, `onStepBack`, accessibility `aria-label` และขนาด 44px บนมือถือ
2. **`useGardens` & React Query Key Structure:** มี Pattern การ invalidate cache และ error mapping ภาษาไทยพร้อมใช้งาน
3. **ระบบ Voice Entry (`VoiceEntryDialog`, `VoiceReviewTable`, `parse-ledger`):** เป็นตัวอย่างที่ดีของการออกแบบ **JWT Verification + Rate Limit + Gemini Strict JSON Schema + User Verification UI ก่อนบันทึกจริง** ซึ่งสามารถนำรูปแบบเดียวกันมาใช้กับ **GeoAI Explainer** และ **Field Ground-Truth Verification** ได้
4. **ระบบ Admin Audit Log (`approval_logs` + Modal Prev/Next):** ใช้เป็นต้นแบบในการตรวจสอบและยืนยันเหตุการณ์ผิดปกติ (Anomaly Review) หรือการอนุมัติแปลง/ข้อมูลคลังยางพาราได้โดยตรง

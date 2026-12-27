# รายงานการสำรวจ Routes และโครงสร้างการนำทาง (EXISTING ROUTES)

> **อ้างอิงหลัก:** `src/App.tsx`, `src/components/layout/AppLayout.tsx`, `src/components/layout/BottomNav.tsx`, `src/components/ui/HomePage.tsx`, `src/components/ui/MorePage.tsx`  
> **สถานะเอกสาร:** Phase 0 — System Audit (สำรวจตามโค้ดจริง ไม่แก้ไขโค้ด)

---

## 1. ตาราง Inventory ของ Routes ทั้งหมดใน `src/App.tsx`

| # | Path | Component (`src/...`) | สิทธิ์ / Guard | Layout Container | ช่องทางเข้าถึงหลัก | สถานะปัจจุบัน (Phase 0 Classification) | ทิศทางใน Platform ใหม่ |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `/` | `HomePage` (`components/ui/HomePage.tsx`) | Public (แสดงข้อมูลเพิ่มเติมเมื่อล็อกอิน) | `AppLayout` (`max-w-lg`) | BottomNav (หน้าแรก) | **Needs Refactoring** | เปลี่ยนเป็น User Intelligence / Map & Plot Summary Dashboard |
| 2 | `/library` | `LibraryPage` (`features/library/...`) | Public (สร้าง/เพิ่มเฉพาะสมาชิก) | `AppLayout` (`max-w-lg`) | BottomNav (คลังพืช) | **Needs Refactoring** | ปรับให้เน้นพืชนำร่องภาคใต้ (ยางพาราเป็นหลัก) + การตีความดัชนีพืช |
| 3 | `/library/:id` | `PlantDetailPage` (`features/library/...`) | Public | `AppLayout` (`max-w-lg`) | คลิกจาก `/library` | **Needs Refactoring** | เพิ่มข้อมูลช่วงอายุ/ผลัดใบยางพาราและค่าอ้างอิง NDVI/NDMI |
| 4 | `/doctor` | `PlantDoctorPage` (`features/plantdoctor/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | BottomNav (หมอพืช), HomePage Card | **Deprecate** | ลดระดับออกจาก BottomNav/Home เพื่อไม่ให้นำภาพถ่ายโรคใบมาแย่งจุดเด่น GeoAI |
| 5 | `/plantdoctor` | `PlantDoctorPage` (`features/plantdoctor/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | Alias Route | **Deprecate** | คง redirect/legacy notice ชั่วคราวในเฟสเปลี่ยนผ่าน ก่อนถอดออกภายหลัง |
| 6 | `/chat` | `ChatPage` (`features/chat/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | BottomNav (แชต AI), HomePage | **Needs Refactoring** | เชื่อม Context แปลงยางพารา ดัชนี NDVI/NDMI และผลวิเคราะห์ GeoAI จริง |
| 7 | `/more` | `MorePage` (`components/ui/MorePage.tsx`) | Public | `AppLayout` (`max-w-lg`) | BottomNav (เพิ่มเติม) | **Needs Refactoring** | จัดโครงสร้างเมนูใหม่ แยกเครื่องมือหลัก/รอง และทางเข้า Admin Workspace |
| 8 | `/garden` | `GardenListPage` (`features/garden/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | HomePage, `/more` | **Needs Refactoring** | ยกระดับเป็น My Farms & GIS Plots พร้อมแผนที่แปลงและสถานะสุขภาพล่าสุด |
| 9 | `/garden/new` | `GardenFormPage` (`features/garden/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | ปุ่มเพิ่มใน `/garden`, `/library/:id` | **Needs Refactoring** | เพิ่มการปักหมุด/วาดขอบเขตแปลง (Polygon), คำนวณไร่อัตโนมัติ, ระบุสายพันธุ์ |
| 10 | `/garden/:id` | `GardenDetailPage` (`features/garden/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | คลิกจาก `/garden` | **Needs Refactoring** | เชื่อมหน้า Plot Analysis (Satellite NDVI/NDMI, Timeline, GeoAI, Field Logs) |
| 11 | `/garden/:id/edit` | `GardenFormPage` (`features/garden/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | ปุ่มแก้ไขใน `/garden/:id` | **Needs Refactoring** | รองรับการแก้ไขขอบเขตแปลงและข้อมูลแปลงเชิงพื้นที่ |
| 12 | `/weather` | `WeatherPage` (`features/weather/...`) | Public | `AppLayout` (`max-w-lg`) | HomePage, `/more` | **Complete** (พร้อมต่อยอด) | ใช้เป็นแหล่งสภาพอากาศระดับแปลง (Rainfall/Temp) ประกอบการวิเคราะห์เมฆและยางพารา |
| 13 | `/calculator` | `CalculatorPage` (`features/calculator/...`) | Public | `AppLayout` (`max-w-lg`) | `/more` | **Keep** (เครื่องมือรอง) | คงไว้เป็น Secondary Tool และดึงพื้นที่จากแปลง GIS มาคำนวณได้ |
| 14 | `/ledger` | `LedgerPage` (`features/ledger/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | `/more` | **Keep** (เครื่องมือรอง) | คงไว้เป็น Secondary Tool (รองรับบันทึกด้วยเสียง AI `parse-ledger`) |
| 15 | `/planner` | `PlannerPage` (`features/planner/...`) | `RequireAuth` | `AppLayout` (`max-w-lg`) | `/more` | **Keep** (เครื่องมือรอง) | คงไว้เป็น Secondary Tool และเชื่อมข้อมูลแปลง/สายพันธุ์ในระยะถัดไป |
| 16 | `/settings` | `SettingsPage` (`features/settings/...`) | Public (บางส่วนเฉพาะสมาชิก) | `AppLayout` (`max-w-lg`) | `/more`, Admin link | **Complete** (ปรับเล็กน้อย) | ธีม, ขนาดตัวอักษร, การแจ้งเตือน, สถานะ Demo/Auth |
| 17 | `/auth` | `AuthPage` (`features/auth/...`) | Public / Profile เมื่อล็อกอิน | `AppLayout` (`max-w-lg`) | Top header Avatar, Guards | **Complete** | คงระบบ Login / Register / Profile / Role Redirect |
| 18 | `/admin` | `AdminPage` (`features/admin/...`) | `RequireAuth` + `RequireAdmin` | `AppLayout` (`max-w-lg` -> แคบเกินไป) | `/more`, `/settings` | **Needs Refactoring (Major)** | แยกเป็น **Admin Workspace** เต็มหน้าจอ (Desktop Sidebar + Analytics + Health + Approvals) |
| 19 | `/docs` | `DocsPage` (`features/docs/...`) | Public | `AppLayout` (`max-w-5xl` บน docs) | `/more` | **Partially Complete** | ต้องอัปเดตเนื้อหาและแผนภาพให้สะท้อนสถาปัตยกรรม GIS/Satellite/GeoAI หลังอัปเกรด |
| — | `*` | `<Navigate to="/" replace />` | Fallback | — | URL ที่ไม่ตรง route | **Keep** | คงไว้เพื่อกัน 404 บน SPA |

---

## 2. การวิเคราะห์โครงสร้าง Navigation และ Layout ปัจจุบัน

1. **ข้อจำกัดของ `AppLayout.tsx`:**
   - ใช้ `max-w-lg` (`512px`) ครอบทุกหน้ายกเว้น `/docs` (`max-w-5xl`)
   - ส่งผลให้หน้า `/admin` ซึ่งมีตารางคิวอนุมัติ ช่องค้นหา ตัวกรองช่วงวันที่ และ Modal รายละเอียด ถูกบีบให้อยู่ในความกว้างมือถือ แม้เปิดบนจอ Desktop และยังติดแถบ `BottomNav` ของผู้ใช้ทั่วไปอยู่ด้านล่าง
2. **การจัดลำดับความสำคัญของ `BottomNav.tsx` ไม่ตรงทิศทางใหม่:**
   - ปัจจุบัน `BottomNav` ประกอบด้วย 5 แท็บ: `หน้าแรก (/)`, `คลังพืช (/library)`, `หมอพืช (/doctor)`, `แชต AI (/chat)`, `เพิ่มเติม (/more)`
   - **ปัญหา:** โมดูลจัดการสวน (`/garden`) ซึ่งเป็นจุดตั้งต้นของการจัดการแปลง GIS กลับถูกซ่อนไว้ในหน้าแรกหรือ `/more` ขณะที่ `/doctor` (วินิจฉัยภาพถ่ายระยะใกล้) อยู่ตำแหน่งกลางของแถบนำทางหลัก
3. **`HomePage.tsx` ยังเน้นทางลัดรวมเครื่องมือ:**
   - แสดงการ์ด 4 เครื่องมือเด่น (`สวนของฉัน`, `หมอพืช AI`, `พยากรณ์อากาศ`, `ถามผู้ช่วย AI`) + รายการแจ้งเตือนรดน้ำ/การตั้งค่า ยังไม่มีแผนที่ภาพรวมแปลง ตัวเลขสรุป NDVI/NDMI ล่าสุด หรือรายการแจ้งเตือนความผิดปกติจากดาวเทียม

---

## 3. ไฟล์ Component และ Asset ที่ไม่ได้ใช้งานหรือเป็น Placeholder

| รายการ | ตำแหน่งไฟล์ | สถานะ | ข้อเสนอแนะ |
| :--- | :--- | :--- | :--- |
| `PlaceholderPage` | `src/components/ui/PlaceholderPage.tsx` | **Unused** (ไม่พบการ `import` ในไฟล์ใดหลังเปลี่ยน `/` เป็น `HomePage`) | ลบหรือเก็บเป็น archive ในเฟสทำความสะอาด |
| `Mascot` | `src/components/mascot/Mascot.tsx` | **Placeholder UI** (ปุ่มลอยมุมขวาล่างที่ไม่มีการทำงาน) | ถอดออกเมื่อเปลี่ยน layout เพื่อลดการบดบังพื้นที่แผนที่บนจอมือถือ |
| Starter Assets | `src/assets/hero.png`, `react.svg`, `vite.svg` | **Unused** (ไฟล์ตัวอย่างของ Vite template ไม่ได้ใช้งานจริง) | ลบเพื่อลดขนาด repo |
| Empty File | `src/features/docs/api.ts` | **0 Bytes** | ใช้ตามจริงหรือลบหากโมดูล docs ใช้ static data |

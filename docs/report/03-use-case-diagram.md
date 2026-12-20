# 3. แผนภาพ Use Case Diagram (UML) — ระบบ Smart Farm Assistant

[← กลับสารบัญเอกสารหลัก](../README.md) | [เปิดแกลเลอรีแผนภาพทั้งหมด (index.html)](./diagrams/index.html) | [ดูโค้ดต้นฉบับ PlantUML (.puml)](./diagrams/sources/use-case-diagram.puml)

> เอกสารนี้อธิบายผู้ใช้งาน (Actors) ขอบเขตระบบ (System Boundary) และกรณีใช้งาน (Use Cases) ตามสัญลักษณ์ **UML Use Case Diagram** โดยอ้างอิงจาก Route, Component, RLS Policy และ Edge Functions จริงในโค้ดปัจจุบัน

---

## 3.1 แผนภาพ Use Case Diagram (กราฟิก SVG)

![แผนภาพ Use Case ระบบ Smart Farm Assistant](./diagrams/use-case-diagram.svg)

*ไฟล์ภาพ: [`docs/report/diagrams/use-case-diagram.svg`](./diagrams/use-case-diagram.svg) | ต้นฉบับที่แก้ไขได้: [`docs/report/diagrams/sources/use-case-diagram.puml`](./diagrams/sources/use-case-diagram.puml)*

---

## 3.2 คำอธิบายตัวแสดง (Actors)

ระบบแบ่งบทบาทผู้ใช้งานและระบบภายนอกออกเป็น 2 กลุ่มชัดเจน (ไม่รวมทุกบทบาทเป็น Actor เดียว) ดังนี้:

### ก. ผู้ใช้งานที่เป็นบุคคล (Primary Human Actors — รูป Stick Figure)

| Actor | บทบาทและเงื่อนไขในระบบจริง | สิทธิ์การสืบทอด (Generalization) |
|---|---|---|
| **ผู้เยี่ยมชม (Guest)** | ผู้ใช้งานทั่วไปที่ยังไม่เข้าสู่ระบบ หรือเปิดเข้าเส้นทางสาธารณะ (`Public Routes`) | Actor ฐาน — เข้าใช้งานหน้าสาธารณะ เช่น `/auth`, `/library`, `/weather`, `/calculator`, `/settings` (ธีม/ฟอนต์), `/docs`, `/more` |
| **สมาชิก (Member)** | ผู้ใช้งานที่ล็อกอินผ่าน Supabase Auth (`profiles.role = 'user'`) และผ่านตัวตรวจ `RequireAuth` | สืบทอดสิทธิ์จาก **ผู้เยี่ยมชม (`Member --|> Guest`)** และเข้าใช้งานส่วนเฉพาะสมาชิก + ข้อมูลส่วนตัวภายใต้ RLS (`user_id = auth.uid()`) |
| **ผู้ดูแลระบบ (Admin)** | ผู้ดูแลระบบที่มี `profiles.role = 'admin'` ผ่านตัวตรวจ `RequireAdmin` และฟังก์ชัน `is_admin()` ใน Postgres RLS | สืบทอดสิทธิ์จาก **สมาชิก (`Admin --|> Member`)** และเพิ่มสิทธิ์จัดการข้อมูลอ้างอิงของระบบ + คิวอนุมัติใน `/admin` |

### ข. ระบบภายนอก (External Secondary Systems — กล่อง `«external system»`)

| External Actor | หน้าที่และจุดเชื่อมต่อในระบบจริง |
|---|---|
| **Supabase Platform** | จัดการ Authentication (`auth.users`, JWT), ฐานข้อมูล Postgres + RLS (`profiles`, `gardens`, `crops`, `approval_logs` ฯลฯ), Storage (`garden-photos`, `case-photos`), Realtime และ Deno Edge Functions |
| **Open-Meteo API** | ให้บริการข้อมูลพยากรณ์อากาศวันนี้และล่วงหน้า 7 วัน โดยไม่ต้องใช้ API Key |
| **OSM Nominatim API** | บริการ Reverse Geocoding แปลงพิกัด `lat/lon` เป็นชื่อตำบล/อำเภอ/จังหวัด/ประเทศภาษาไทย (`accept-language=th`) พร้อม Rate Limit ไม่เกิน 1 ครั้ง/วินาที |
| **Google Gemini API** | ประมวลผล AI สำหรับแชตผู้ช่วย (`chat`), วิเคราะห์อาการพืช (`diagnose`) และแยกข้อความเสียงเป็นรายการบัญชี (`parse-ledger`) โดยเรียกผ่าน Edge Functions เท่านั้น (`GEMINI_API_KEY` ฝั่งเซิร์ฟเวอร์) |
| **Browser APIs** | ความสามารถฝั่งเบราว์เซอร์ของผู้ใช้ ได้แก่ Geolocation API (พิกัด GPS), Web Speech API (`th-TH`) / MediaRecorder (รับเสียง) และ HTML5 Canvas (ย่อรูป `<= 1280px` / `<= 1024px`) |

---

## 3.3 คำอธิบายกรณีใช้งาน (Use Cases) แยกตามระดับสิทธิ์

### โซนที่ 1: กรณีใช้งานสำหรับบุคคลทั่วไป (Public Routes)

| รหัส | ชื่อ Use Case | เส้นทาง / ส่วนประกอบอ้างอิง | คำอธิบาย |
|---|---|---|---|
| **UC-01** | สมัครสมาชิก / เข้าสู่ระบบ | `/auth` (`AuthPage.tsx`, `AuthContext.tsx`, `handle_new_user()`) | สมัครด้วยอีเมลและรหัสผ่าน (`>= 6` ตัว), เข้าสู่ระบบ และสร้าง/ดึงแถวใน `profiles` อัตโนมัติ |
| **UC-02** | ค้นหาและอ่านคลังพืช | `/library`, `/library/:id` (`LibraryPage.tsx`, `PlantDetailPage.tsx`) | ค้นหาตามชื่อ กรองประเภท `พืชสวน`/`พืชไร่` อ่านวิธีปลูกและระยะการเติบโต (`plants`, `varieties`, `growth_stages`) แบบ Realtime |
| **UC-03** | ดูพยากรณ์อากาศ 7 วัน | `/weather` (`WeatherPage.tsx`, `src/lib/weather.ts`) | เลือก 1 ใน 7 จังหวัด หรือพิกัดล่าสุดจาก `localStorage` เพื่อดึงพยากรณ์อากาศและคำแนะนำดูแลสวนจาก Open-Meteo |
| **UC-04** | ระบุตำแหน่ง GPS และแปลงชื่อสถานที่ไทย | `/weather` (`useWeather.ts`, `weather/api.ts`) | ส่วนขยายจาก UC-03 เมื่อผู้ใช้กดปุ่ม "ตำแหน่งปัจจุบัน" เพื่อขอ GPS แล้วแปลงชื่อตำบล/อำเภอ/จังหวัดภาษาไทยผ่าน Nominatim |
| **UC-05** | คำนวณต้น ปุ๋ย และคำนวณน้ำ | `/calculator` (`CalculatorPage.tsx`, `src/lib/calc.ts`) | คำนวณจำนวนต้น ปริมาณปุ๋ย/กระสอบ 50 กก. และปริมาณน้ำที่ต้องใช้ (ไม่มีส่วนผสมสารเคมี/ยาแล้ว) |
| **UC-06** | เลือกพืชแนะนำจากฐานข้อมูล | `/calculator` (`CropPicker.tsx`, `005_crops_calculator.sql`) | ส่วนขยายจาก UC-05 สำหรับค้นหา/เลือกพืชจากตาราง `crops` (22 ชนิด) เพื่อเติมค่าแนะนำอัตโนมัติและคืนค่าแนะนำได้ |
| **UC-07** | ปรับธีม/ฟอนต์ และดูเอกสาร `/docs` | `/settings`, `/docs`, `/more` (`SettingsPage.tsx`, `DocsPage.tsx`) | เปลี่ยนโหมดสว่าง/มืด ปรับขนาดตัวอักษร อ่านเอกสารในแอป และเปิดเมนูลัดทั้งหมด |

### โซนที่ 2: กรณีใช้งานสำหรับสมาชิก (Authenticated Member — ต้องผ่าน `RequireAuth`)

| รหัส | ชื่อ Use Case | เส้นทาง / ส่วนประกอบอ้างอิง | คำอธิบาย |
|---|---|---|---|
| **UC-08** | ตรวจสอบสิทธิ์สมาชิก (`RequireAuth`) | `AuthGuards.tsx` + Supabase RLS | Use Case กลางที่ถูก `«include»` จากฟีเจอร์สมาชิกทุกตัว เพื่อยืนยันว่าผู้ใช้ล็อกอินแล้วและส่งไปยัง `/auth` หากยังไม่ได้ล็อกอิน |
| **UC-09** | เพิ่มพืชลงสวนของฉัน | `/library/:id` → `/garden/new?plantId=...` | ส่วนขยายจาก UC-02 เมื่อผู้ใช้ดูรายละเอียดพืชแล้วกดปุ่มเพิ่มลงสวนของตน ระบบบังคับผ่านสิทธิ์สมาชิกก่อนบันทึก |
| **UC-10** | จัดการสวน กิจกรรม และดูตัวเตือนรดน้ำ 2 วัน | `/garden`, `/garden/new`, `/garden/:id`, `/garden/:id/edit` | เพิ่ม/แก้ไข/ลบแปลงปลูก แนบรูปภาพ (ย่อ `<= 1280px` อัปโหลดเข้า `garden-photos`) บันทึกกิจกรรม `garden_logs` และแสดงคำเตือนเมื่อไม่ได้รดน้ำ `>= 2` วัน |
| **UC-11** | วิเคราะห์โรคพืชจากรูปและอาการ | `/doctor`, `/plantdoctor` (`PlantDoctorPage.tsx`) | แนบรูปอาการพืชพร้อมกรอกช่อง "บรรยายอาการเพิ่มเติม (ถ้ามี)" เพื่อวิเคราะห์และดูประวัติเคสของตนเอง (รวมถึงสถานะ/เหตุผลที่แอดมินตรวจแล้ว) |
| **UC-12** | ย่อรูป JPEG `<= 1024px` และเรียก EF `diagnose` | `plantdoctor/api.ts`, `supabase/functions/diagnose/index.ts` | ขั้นตอนบังคับของ UC-11 เพื่อย่อรูปฝั่งหน้าเว็บเป็น JPEG อัปโหลด `case-photos` และส่งรูป+อาการให้ Edge Function `diagnose` |
| **UC-13** | ถาม-ตอบแชตผู้ช่วย AI (RAG) และสั่งงานด้วยเสียง | `/chat` (`ChatPage.tsx`) | ถามคำถามเกษตรด้วยการพิมพ์หรือปุ่มไมค์ (Web Speech `th-TH`), ดูคำตอบสตรีมแบบเรียลไทม์ และกดปุ่มล้างประวัติแชตได้ |
| **UC-14** | ค้นบริบทพืช (RAG) และสตรีมผ่าน EF `chat` | `chat/api.ts`, `supabase/functions/chat/index.ts` | ขั้นตอนบังคับของ UC-13 ที่บันทึกคำถามลง `chat_messages` ค้นข้อมูลพืช 3 คำแรก และส่งประวัติ 8 ข้อความล่าสุดสตรีม SSE จาก Gemini |
| **UC-15** | บันทึกรายรับ-รายจ่าย (`/ledger`) | `/ledger` (`LedgerPage.tsx`) | บันทึก แก้ไข ลบ และดูสรุปรายรับ-รายจ่ายครัวเรือน/สวนในตาราง `ledger_entries` |
| **UC-16** | พูดบันทึกด้วย AI (`parse-ledger`) และตรวจสอบก่อนบันทึก | `VoiceEntryDialog.tsx`, `VoiceReviewTable.tsx`, `parse-ledger` | ส่วนขยายจาก UC-15: กดไมค์พูดหลายรายการในประโยคเดียว ส่งให้ Edge Function `parse-ledger` แยกเป็นตารางแก้ไขได้ แล้วผู้ใช้ยืนยันก่อนบันทึกจริง |
| **UC-17** | วางแผนทำไร่ (`/planner`) | `/planner` (`PlannerPage.tsx`) | เลือกสายพันธุ์ (`varieties`) คำนวณจำนวนต้น ต้นทุนรวม รายได้คาดหวัง และบันทึกแผนลงตาราง `farm_plans` |
| **UC-18** | เปิด/ปิดกำไรสุทธิ และพิมพ์/คัดลอกรายงาน | `PlannerPage.tsx` (`localStorage` `smart-farm-show-net-profit`) | ส่วนขยายจาก UC-17 สำหรับซ่อน/แสดงกำไรสุทธิบนหน้าจอและในรายงานที่สั่งพิมพ์/คัดลอก |

### โซนที่ 3: กรณีใช้งานสำหรับผู้ดูแลระบบ (Admin Only — ต้องผ่าน `RequireAdmin`)

| รหัส | ชื่อ Use Case | เส้นทาง / ส่วนประกอบอ้างอิง | คำอธิบาย |
|---|---|---|---|
| **UC-20** | ตรวจสอบสิทธิ์แอดมิน (`RequireAdmin` + `is_admin`) | `AuthGuards.tsx` + `is_admin()` RPC/RLS | ตรวจทั้งฝั่ง UI (ส่งผู้ใช้ทั่วไปกลับ `/`) และฝั่งเซิร์ฟเวอร์/Postgres ก่อนดึงข้อมูลหรืออนุมัติรายการใด ๆ |
| **UC-21** | เพิ่ม/ลบข้อมูลพืชและโรคพืช | `/admin` (`AdminPage.tsx`) | เพิ่มและจัดการข้อมูลพื้นฐานในตาราง `plants`, `varieties`, `diseases` |
| **UC-22** | ดูคิวอนุมัติ ตรวจรายละเอียด ก่อน/หลัง และอนุมัติ/ปฏิเสธ | `/admin` (`ApprovalQueueTable.tsx`, `ApprovalDetailModal.tsx`) | ค้นหา กรองตามประเภท/สถานะ/ช่วงวันที่ เรียงลำดับ แบ่งหน้า เปิดดูรายละเอียดผู้ส่ง รูปขยาย ไฟล์แนบ JSON และเทียบข้อมูลก่อน/หลัง ก่อนกดอนุมัติหรือปฏิเสธ |
| **UC-23** | บันทึก Audit Log (`approval_logs`) และแจ้งเตือนผลให้ผู้ส่ง | `006_admin_approvals.sql` (`process_approval`) | ทำงานอัตโนมัติใน Transaction เดียวเมื่ออนุมัติ/ปฏิเสธ: อัปเดตสถานะตารางหลัก, บันทึก `kb_approved` (เมื่ออนุมัติ), บันทึก `approval_logs` และส่งแจ้งเตือนลง `mock_notifications` |
| **UC-24** | ระบุเหตุผลที่ปฏิเสธ (บังคับ) | `ApprovalDetailModal.tsx` | ส่วนขยายของ UC-22 เมื่อแอดมินเลือกปฏิเสธรายการ ระบบบังคับให้กรอกเหตุผลก่อนยืนยัน และนำเหตุผลนั้นไปแสดงให้ผู้ส่งเห็น |

---

## 3.4 สรุปความสัมพันธ์ UML (`«include»` และ `«extend»`)

- **`«include»` (ต้องทำร่วมเสมอ)**:
  - `UC-10`, `UC-11`, `UC-13`, `UC-15`, `UC-17` (และ `UC-09`) `«include»` → **UC-08 (RequireAuth)** เพราะ Route เหล่านี้ถูกล็อกด้วยตัวตรวจสิทธิ์สมาชิก
  - `UC-11` `«include»` → **UC-12** (ย่อรูปและเรียก Edge Function `diagnose`)
  - `UC-13` `«include»` → **UC-14** (ดึงบริบท RAG และสตรีม SSE จาก Edge Function `chat`)
  - `UC-21`, `UC-22` `«include»` → **UC-20** (ตรวจสิทธิ์แอดมินทั้ง UI และ `is_admin()` ฝั่งเซิร์ฟเวอร์)
  - `UC-22` `«include»` → **UC-23** (ทุกการตัดสินใจต้องลง `approval_logs` และแจ้งผลผู้ส่งใน Transaction เดียว)
- **`«extend»` (ทางเลือกเพิ่มเติมตามการกระทำของผู้ใช้)**:
  - **UC-04** (GPS + Nominatim) `«extend»` → `UC-03` (เฉพาะเมื่อกดปุ่ม "ตำแหน่งปัจจุบัน")
  - **UC-06** (เลือกพืชจาก `crops`) `«extend»` → `UC-05` (ผู้ใช้เลือกกรอกตัวเลขเองได้โดยไม่เลือกพืช)
  - **UC-09** (เพิ่มลงสวน) `«extend»` → `UC-02` (เฉพาะเมื่อดูรายละเอียดพืชแล้วกดเพิ่มลงสวน)
  - **UC-16** (พูดบันทึกด้วยเสียง AI) `«extend»` → `UC-15` (ผู้ใช้กรอกรายการบัญชีด้วยมือตามปกติได้)
  - **UC-18** (เปิด/ปิดกำไรสุทธิและรายงาน) `«extend»` → `UC-17` (สลับเปิด/ปิดการแสดงผลและส่งออกตามต้องการ)
  - **UC-24** (กรอกเหตุผลปฏิเสธ) `«extend»` → `UC-22` (เกิดเฉพาะกรณีที่แอดมินเลือก "ปฏิเสธ")

---

## 3.5 ขอบเขตระบบและข้อสมมติที่ต้องยืนยัน (Assumptions & Gaps)

เพื่อไม่ให้เอกสารอธิบายเกินความจริงของโค้ด รายการด้านล่างนี้คือจุดที่พบในโค้ด/ฐานข้อมูลแต่ **ยังไม่เชื่อมครบวงจร หรือยังเป็นโหมดสาธิต** จึงยังไม่รวมเป็น Use Case ที่ทำงานจริงในระบบปัจจุบัน (ต้องรอผู้ใช้ยืนยันแนวทางก่อนพัฒนาต่อ):

1. **การแจ้งเตือน LINE / SMS ใน `/settings`**: ปัจจุบันหน้าตั้งค่าจำลองการบันทึกข้อความลงตาราง `mock_notifications` เท่านั้น (ยังไม่เชื่อม LINE Messaging API หรือผู้ให้บริการ SMS จริง; ส่วนหน้าแรก `/` ได้สลับมาใช้ [`src/components/ui/HomePage.tsx`](file:///c:/smart-farm/src/components/ui/HomePage.tsx) จริงแล้ว)
2. **มาสคอต (`Mascot.tsx`) และกราฟเติบโต (`growth_metrics`)**: โค้ดยังเป็น placeholder สำหรับ Mascot และยังไม่มีหน้าจอแสดงกราฟจากตาราง `growth_metrics` บนหน้า `/library/:id`
3. **ความถี่รดน้ำรายพืชและตารางที่ยังไม่เปิด UI เต็มรูปแบบ**: การแจ้งเตือนรดน้ำใน `/garden` ใช้ค่าคงที่ 2 วัน (`DEFAULT_WATER_INTERVAL_DAYS = 2`) และตาราง `reminders`, `case_followups`, `treatments`, `popular_questions`, `usage_stats` ใน `001_init.sql` ยังมีอยู่เพื่อรองรับอนาคตแต่ยังไม่ได้ผูกหน้าจอครบทุกตาราง
4. **ลำดับรหัส UC**: แผนภาพใช้รหัส `UC-01` ถึง `UC-18` และ `UC-20` ถึง `UC-24` (รวม 23 Use Cases, ข้าม `UC-19` โดยตั้งใจเว้นไว้สำหรับฟีเจอร์จัดการโปรไฟล์/ตั้งค่าบัญชีส่วนบุคคลหากต้องการแยกจาก `UC-07` ในอนาคต)
5. **Bucket `case-photos` บน Supabase**: หากยังไม่ได้สร้าง Bucket `case-photos` บนโปรเจกต์ Supabase จริง ระบบหมอพืชยังวิเคราะห์ AI ต่อได้พร้อมแจ้งคำเตือน แต่จะบันทึก URL รูปถาวรไม่สำเร็จจนกว่าจะสร้าง Bucket และรันนโยบาย Storage ใน `004` แล้ว

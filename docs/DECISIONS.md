# บันทึกการตัดสินใจ (DECISIONS.md)

- 2026-12-20: ใช้โหมดทำงานต่อเนื่องสำหรับ 9 โมดูลที่เหลือ โดยยึดโครงสร้างและสไตล์พื้นฐานเดียวกับ `library` และ `garden`
- 2026-12-20 (weather): ใช้ Open-Meteo API ฟรี (ไม่ต้องใช้ API key) พร้อมตัวเลือกจังหวัดตัวอย่างในไทยและปุ่มใช้พิกัด GPS ปัจจุบัน และเก็บพิกัดล่าสุดใน `localStorage` เพื่อไม่ต้องแก้ตารางฐานข้อมูลเดิม
- 2026-12-20 (calculator): คำนวณในเบราว์เซอร์ทั้งหมด 3 สูตร (จำนวนต้น, ปริมาณปุ๋ย, ผสมสาร/น้ำ) ไม่สร้างตารางในฐานข้อมูล
- 2026-12-20 (ledger / planner): ใช้ตาราง `ledger_entries` และ `farm_plans` เดิมใน `001_init.sql` (มี RLS อยู่แล้ว) โดยไม่สร้างตารางซ้ำ
- 2026-12-20 (plantdoctor): เพิ่ม `004_storage_case_photos.sql` สำหรับ Storage policy ของ `case-photos` และให้แสดง `"ระบบ AI ยังไม่พร้อมใช้งาน"` เมื่อ Edge Function `diagnose` ยังไม่พร้อมใช้งาน
- 2026-12-20 (chat): ค้นข้อมูลอ้างอิงจาก `plants` (RAG) ก่อนเรียก Edge Function `chat` และรองรับสั่งงานด้วยเสียง Web Speech API (`th-TH`) พร้อม fallback `"ระบบ AI ยังไม่พร้อมใช้งาน"`
- 2026-12-20 (settings): ซิงก์ธีมและขนาดตัวอักษรทั้ง `localStorage` และ `profiles` และใช้ `mock_notifications` สำหรับตัวอย่างแจ้งเตือน LINE/SMS (โหมดสาธิต)
- 2026-12-20 (admin): ใช้ `RequireAdmin` + RLS `is_admin()` จัดการ `plants`, `varieties` (อนุมัติ `verified`), `diseases` พร้อม Realtime subscription
- 2026-12-20 (docs): ใช้ `mermaid` แบบ dynamic import เพื่อแสดงแผนภาพสถาปัตยกรรม, Wireframe, Use Case และรายงานประสิทธิภาพ
- 2026-12-20 (การเชื่อมต่อ): ไม่ได้แก้ไขโค้ดภายในของ `auth`, `library`, `garden` เพิ่มเติม ยกเว้นการเชื่อม route ใน `App.tsx` และ `MorePage.tsx` (และ `plantdoctor` เรียกใช้ `usePlantOptionsQuery` จาก `garden` โดยไม่แก้ไฟล์ของ `garden`)

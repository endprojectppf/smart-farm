# 06. ขั้นตอนการใช้งานระบบ (User Flows)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [6.1 ผังการเข้าใช้งานหลักและสิทธิ์](#61-ผังการเข้าใช้งานหลักและสิทธิ์)
- [6.2 ขั้นตอนบันทึกสวนและตัวเตือนรดน้ำ](#62-ขั้นตอนบันทึกสวนและตัวเตือนรดน้ำ)
- [6.3 ขั้นตอนพูดบันทึกรายการบัญชีครัวเรือน](#63-ขั้นตอนพูดบันทึกรายการบัญชีครัวเรือน)
- [6.4 ขั้นตอนตรวจสอบและอนุมัติของ Admin](#64-ขั้นตอนตรวจสอบและอนุมัติของ-admin)

---

## 6.1 ผังการเข้าใช้งานหลักและสิทธิ์

```mermaid
flowchart TD
  Start([เปิดเว็บแอป /]) --> CheckAuth{เข้าสู่ระบบแล้วหรือยัง}
  CheckAuth -- ยังไม่ล็อกอิน --> Public["ดูหน้าแรก, /library, /weather, /calculator, /docs, /settings(ธีม)"]
  CheckAuth -- ล็อกอินแล้ว --> Member["ใช้งานทุกฟังก์ชันส่วนตัว: /garden, /doctor, /chat, /ledger, /planner"]
  Member --> CheckAdmin{profiles.role == 'admin'?}
  CheckAdmin -- ใช่ --> Admin["เข้า /admin จัดการพืช/โรค และคิวอนุมัติ"]
  CheckAdmin -- ไม่ใช่ --> RedirectHome["ส่งกลับหน้าแรก /"]
```

---

## 6.2 ขั้นตอนบันทึกสวนและตัวเตือนรดน้ำ

```mermaid
flowchart LR
  Lib["/library/:id กด 'เพิ่มลงสวนของฉัน'"] --> Form["/garden/new?plantId=..."]
  Form --> Upload["ย่อรูป <=1280px อัปโหลด garden-photos"]
  Upload --> Save["บันทึกตาราง gardens"]
  Save --> Detail["/garden/:id กด 'บันทึกกิจกรรม' (รดน้ำ/ใส่ปุ๋ย/พ่นยา)"]
  Detail --> CheckDays["คำนวณวันล่าสุดที่รดน้ำ vs 2 วัน"]
  CheckDays -- ">= 2 วัน" --> Badge["แสดงป้ายเตือนบนการ์ด /garden และ /"]
  CheckDays -- "< 2 วัน" --> Hide["ซ่อนป้ายเตือน"]
```

---

## 6.3 ขั้นตอนพูดบันทึกรายการบัญชีครัวเรือน

```mermaid
flowchart TD
  Ledger["/ledger กดปุ่ม 'พูด'"] --> Mic["VoiceEntryDialog: Web Speech API (th-TH) หรือ MediaRecorder"]
  Mic --> EditText["ตรวจ/แก้ไขข้อความสด"]
  EditText --> CallEF["เรียก Edge Function parse-ledger (ไม่ลง DB)"]
  CallEF --> Review["VoiceReviewTable: ตรวจสอบ/แก้/ลบ/เพิ่มแถว & ไฮไลต์ confidence ต่ำ"]
  Review -- พูดใหม่ --> Mic
  Review -- ยืนยันบันทึกทั้งหมด --> SaveDB["บันทึกผ่าน createLedgerEntry ลง ledger_entries (source='voice')"]
```

---

## 6.4 ขั้นตอนตรวจสอบและอนุมัติของ Admin

```mermaid
flowchart TD
  AdminTab["/admin แท็บ 'คิวอนุมัติ'"] --> Filter["ค้นหา / กรองประเภท-สถานะ-วันที่ / เรียงลำดับ"]
  Filter --> OpenModal["กด 'ดูรายละเอียด' -> ApprovalDetailModal"]
  OpenModal --> Inspect["ตรวจข้อมูลทั้งหมด, รูปขยาย, ผู้ส่ง, ก่อน/หลัง, Audit Log"]
  Inspect --> Action{เลือกดำเนินการ}
  Action -- อนุมัติ --> ConfirmApprove["ยืนยันอนุมัติ -> RPC process_approval"]
  Action -- ปฏิเสธ --> Reason["กรอกเหตุผล (บังคับ) -> ยืนยันปฏิเสธ -> RPC process_approval"]
  ConfirmApprove --> Tx["Transaction: อัปเดตตาราง + kb_approved + approval_logs + แจ้งเตือนผู้ส่ง"]
  Reason --> Tx
```

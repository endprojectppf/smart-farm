# สารบัญเอกสารโปรเจกต์ Smart Farm Assistant (ผู้ช่วยประจำสวน)

เอกสารชุดนี้จัดทำขึ้นจากโค้ดจริงในโปรเจกต์ `smart-farm` (อัปเดตล่าสุด: 2026-12-20) เพื่อใช้อ้างอิงสำหรับการพัฒนา ทดสอบ ดูแลระบบ และนำขึ้นออนไลน์

## สารบัญหลัก

| หมวด | เอกสาร | รายละเอียด |
|---|---|---|
| ภาพรวม | [01-overview.md](./01-overview.md) | ภาพรวมระบบ วัตถุประสงค์ กลุ่มผู้ใช้ เทคโนโลยี และเวอร์ชัน |
| สถาปัตยกรรม | [02-architecture.md](./02-architecture.md) | โครงสร้างระบบ การไหลของข้อมูล และ Edge Functions (Mermaid) |
| ฟีเจอร์รายหน้า | [03-features/](./03-features/home.md) | สเปกละเอียด 12 หัวข้อต่อฟีเจอร์ (14 หน้าจอ) |
| ฐานข้อมูล | [04-database.md](./04-database.md) | ตาราง คอลัมน์ ความสัมพันธ์ RLS และแผนภาพ ER (Mermaid) |
| API & Edge Functions | [05-api-edge-functions.md](./05-api-edge-functions.md) | รายละเอียด Edge Functions, Input/Output, Error และ Secret |
| ขั้นตอนผู้ใช้ | [06-user-flows.md](./06-user-flows.md) | Flowchart การใช้งานฝั่งผู้ใช้และแอดมิน (Mermaid) |
| สิทธิ์การใช้งาน | [07-roles-permissions.md](./07-roles-permissions.md) | ตารางสิทธิ์การเข้าถึงและการแก้ไขข้อมูลแยกตาม Role |
| ติดตั้งและ Deploy | [08-setup-deploy.md](./08-setup-deploy.md) | ขั้นตอนติดตั้ง รัน SQL ตั้ง Secret Deploy และขึ้น Vercel |
| การทดสอบ | [09-testing.md](./09-testing.md) | ชุดทดสอบด้วยมือทุกฟีเจอร์ (ขั้นตอน / ผลที่คาดหวัง / สถานะ) |
| ความปลอดภัย | [10-security.md](./10-security.md) | การจัดการ Key, RLS, Storage Policy และข้อควรระวัง |
| ก่อนขึ้นออนไลน์ | [11-checklist-before-launch.md](./11-checklist-before-launch.md) | เช็กลิสต์ก่อนเปิดใช้งานจริงบน Production |
| ประวัติการอัปเกรด | [12-changelog.md](./12-changelog.md) | สรุปการอัปเกรดทั้ง 7 ข้อ และฟีเจอร์เสริม |
| คำศัพท์ & FAQ | [13-glossary-faq.md](./13-glossary-faq.md) | คำศัพท์เทคนิค/เกษตร และคำถามที่พบบ่อย |
| Wireframe | [wireframes/index.html](./wireframes/index.html) | แกลเลอรีภาพร่าง UI (Desktop 1440px & Mobile 390px) และ Sitemap |
| Use Case Diagram | [report/03-use-case-diagram.md](./report/03-use-case-diagram.md) | แผนภาพ Use Case (UML แท้) แยกบทบาทผู้ใช้และระบบภายนอก |
| แผนภาพกระบวนการ | [report/04-process-diagrams.md](./report/04-process-diagrams.md) | แผนภาพ Flowchart & Sequence Diagram ครบทุกฟีเจอร์ (9 กระบวนการ) |
| แกลเลอรีแผนภาพ | [report/diagrams/index.html](./report/diagrams/index.html) | หน้าเว็บแกลเลอรีรวมแผนภาพ SVG พร้อมโหมดขยายดูขนาดใหญ่และไฟล์ต้นฉบับ |

---

## ลำดับการอ่านที่แนะนำ
1. **ผู้บริหาร / อาจารย์ / ผู้ตรวจงาน**: อ่าน `01-overview.md` → `02-architecture.md` → [Use Case](./report/03-use-case-diagram.md) → [แผนภาพกระบวนการ](./report/04-process-diagrams.md) → เปิด [report/diagrams/index.html](./report/diagrams/index.html) และ [wireframes/index.html](./wireframes/index.html) → `12-changelog.md`
2. **นักพัฒนา / ผู้ดูแลต่อ**: อ่าน `01-overview.md` → `04-database.md` → `05-api-edge-functions.md` → `03-features/*.md` → `08-setup-deploy.md`
3. **ผู้ทดสอบ (QA)**: อ่าน `07-roles-permissions.md` → `09-testing.md` → `11-checklist-before-launch.md`

---

## ดัชนีฟีเจอร์ใน `03-features/`
1. [หน้าแรก (Home)](./03-features/home.md) — `/`
2. [สมัคร / เข้าสู่ระบบ / โปรไฟล์ (Auth)](./03-features/auth.md) — `/auth`
3. [คลังความรู้พืช (Library)](./03-features/library.md) — `/library`, `/library/:id`
4. [สวนของฉัน (Garden)](./03-features/garden.md) — `/garden`, `/garden/new`, `/garden/:id`, `/garden/:id/edit`
5. [หมอพืช AI (Plant Doctor)](./03-features/plantdoctor.md) — `/doctor`
6. [แชตผู้ช่วยสวน (Chat)](./03-features/chat.md) — `/chat`
7. [พยากรณ์อากาศ (Weather)](./03-features/weather.md) — `/weather`
8. [เครื่องคำนวณและคำนวณน้ำ (Calculator)](./03-features/calculator.md) — `/calculator`
9. [บัญชีครัวเรือนและปุ่มพูด (Ledger)](./03-features/ledger.md) — `/ledger`
10. [วางแผนทำไร่ (Planner)](./03-features/planner.md) — `/planner`
11. [ตั้งค่าและแจ้งเตือน (Settings)](./03-features/settings.md) — `/settings`
12. [ระบบจัดการแอดมินและคิวอนุมัติ (Admin)](./03-features/admin.md) — `/admin`
13. [ศูนย์เอกสารในแอป (Docs)](./03-features/docs.md) — `/docs`
14. [เมนูเพิ่มเติม (More)](./03-features/more.md) — `/more`

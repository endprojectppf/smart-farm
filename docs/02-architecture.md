# 02. สถาปัตยกรรมระบบ (Architecture)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [2.1 แผนภาพสถาปัตยกรรมภาพรวม](#21-แผนภาพสถาปัตยกรรมภาพรวม)
- [2.2 โครงสร้างโฟลเดอร์ซอร์สโค้ด](#22-โครงสร้างโฟลเดอร์ซอร์สโค้ด)
- [2.3 การไหลของข้อมูล (Data Flow)](#23-การไหลของข้อมูล-data-flow)
- [2.4 สถาปัตยกรรม Edge Functions](#24-สถาปัตยกรรม-edge-functions)

---

## 2.1 แผนภาพสถาปัตยกรรมภาพรวม

```mermaid
flowchart TB
  subgraph Client["ฝั่งผู้ใช้ (Browser / Mobile PWA 375px-1440px)"]
    UI["React 19 + Tailwind CSS + Lucide Icons"]
    Router["React Router (RequireAuth / RequireAdmin)"]
    Query["TanStack Query (Cache & Realtime Sync)"]
    WebAPI["Browser APIs: Geolocation / Web Speech / MediaRecorder / Canvas Resize"]
    UI --> Router --> Query
    UI --> WebAPI
  end

  subgraph ExternalFree["บริการภายนอกฟรี (ไม่ต้องใช้ Key)"]
    OpenMeteo["Open-Meteo API (พยากรณ์ 7 วัน)"]
    Nominatim["OSM Nominatim (Reverse Geocoding ไทย)"]
  end

  subgraph Supabase["Supabase Platform"]
    Auth["Supabase Auth (JWT + Trigger handle_new_user)"]
    DB["PostgreSQL + RLS + RPC (22 ตาราง)"]
    Storage["Storage Buckets (garden-photos, case-photos)"]
    RT["Supabase Realtime (plants, varieties, diseases, diagnosis_cases)"]
    EF["Edge Functions (Deno): chat / diagnose / parse-ledger"]
  end

  Gemini["Google Gemini API (ใช้ GEMINI_API_KEY จาก Secret เท่านั้น)"]

  Query --> Auth
  Query --> DB
  Query --> Storage
  RT --> Query
  WebAPI --> OpenMeteo
  WebAPI --> Nominatim
  Query --> EF
  EF --> Gemini
```

---

## 2.2 โครงสร้างโฟลเดอร์ซอร์สโค้ด

```text
smart-farm/
├── src/
│   ├── App.tsx                     # กำหนด Routes และ Providers (QueryClient, Theme, Auth)
│   ├── components/
│   │   ├── layout/                 # AppLayout, BottomNav, ThemeContext
│   │   ├── mascot/                 # Mascot (placeholder)
│   │   └── ui/                     # BackButton, HomePage, MorePage, PlaceholderPage
│   ├── features/                   # แยกโมดูลอิสระ: api.ts, types.ts, hooks/, components/
│   │   ├── admin/                  # คิวอนุมัติ, Modal รายละเอียด, จัดการพืช/โรค
│   │   ├── auth/                   # AuthContext, useAuth, AuthGuards, Login/Register/Profile
│   │   ├── calculator/             # CropPicker, CalculatorPage (ต้น, ปุ๋ย, น้ำ)
│   │   ├── chat/                   # ChatPage (SSE streaming + เสียง + ล้างแชต)
│   │   ├── docs/                   # DocsPage (Mermaid, Wireframe, UseCase)
│   │   ├── garden/                 # GardenListPage, GardenFormPage, GardenDetailPage
│   │   ├── ledger/                 # LedgerPage, VoiceEntryDialog, VoiceReviewTable
│   │   ├── library/                # LibraryPage, PlantCard, PlantDetailPage, VarietyInfoCard
│   │   ├── planner/                # PlannerPage (คำนวณกำไร + สวิตช์แสดง/ซ่อน + พิมพ์)
│   │   ├── plantdoctor/            # PlantDoctorPage (ย่อรูป 1024px + ประวัติเคส)
│   │   ├── settings/               # SettingsPage (ธีม, ฟอนต์, โปรไฟล์, แจ้งเตือน)
│   │   └── weather/                # WeatherPage (Open-Meteo + Nominatim + แคชพิกัด)
│   ├── hooks/                      # useTheme
│   ├── lib/                        # supabase.ts, weather.ts, calc.ts
│   ├── styles/                     # index.css (--font-scale, .dark, .touch-target)
│   └── types/                      # db.ts (TypeScript interfaces ตรงตาม SQL)
└── supabase/
    ├── migrations/                 # 001_init.sql ถึง 006_admin_approvals.sql
    ├── seed/                       # plants.sql
    └── functions/                  # chat/, diagnose/, parse-ledger/
```

---

## 2.3 การไหลของข้อมูล (Data Flow)
1. **การอ่าน/เขียนข้อมูลทั่วไป**: Component เรียก Hook (`TanStack Query`) → เรียกฟังก์ชันใน `api.ts` → เรียก `supabase` client (`src/lib/supabase.ts`) → Postgres ตรวจสอบสิทธิ์ด้วย RLS ก่อนคืนข้อมูล
2. **การอัปเดตแบบ Realtime**: `usePlants` และ `useAdmin` เปิด `supabase.channel(...)` ฟังการเปลี่ยนแปลงใน `plants`, `varieties`, `diseases`, `diagnosis_cases` และสั่ง `invalidateQueries` อัตโนมัติ
3. **การย่อรูปฝั่งเบราว์เซอร์**: `garden` (ไม่เกิน `1280px`) และ `plantdoctor` (ไม่เกิน `1024px`, บีบอัด JPEG 0.8) ย่อรูปด้วย HTML Canvas ก่อนอัปโหลดเข้า Storage หรือส่งเข้า Edge Function

---

## 2.4 สถาปัตยกรรม Edge Functions

```mermaid
sequenceDiagram
  actor User as ผู้ใช้
  participant FE as หน้าเว็บ (React)
  participant EF as Edge Function (Supabase)
  participant GM as Gemini API (v1beta)

  User->>FE: ส่งคำถาม / รูปภาพ / เสียงบัญชี
  FE->>EF: POST + JWT / Anon Key
  EF->>EF: ตรวจ GEMINI_API_KEY (และ JWT/Rate limit สำหรับ parse-ledger)
  loop ลองโมเดลหลักและ Fallback (gemini-4-hydrogen -> 2.5-flash -> ...)
    EF->>GM: generateContent / streamGenerateContent (thinkingLevel=LOW)
    GM-->>EF: ผลลัพธ์ JSON หรือ SSE Stream
  end
  EF-->>FE: ส่งคำตอบกลับ (ถ้าพังส่งข้อความไทย "ระบบ AI ยังไม่พร้อมใช้งาน")
  FE-->>User: แสดงผล / ให้ตรวจยืนยันก่อนบันทึก DB
```

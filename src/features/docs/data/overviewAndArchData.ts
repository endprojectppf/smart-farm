import type { TechStackItem } from '../types'

export const PROJECT_METADATA = {
  title: 'Smart Farm Assistant (ผู้ช่วยประจำสวน)',
  subtitle: 'เว็บแอปพลิเคชันบริหารจัดการสวนและเกษตรกรยุคใหม่ (Mobile-first PWA)',
  versionDate: '2026-12-20',
  designPrinciples: [
    'ออกแบบเป็น Progressive Web App (PWA) ภาษาไทยทั้งระบบ รองรับมือถือตั้งแต่ 375px จนถึงจอเดสก์ท็อป 1440px',
    'ใช้โครงสร้างพื้นฐานและบริการภายนอกที่มี Free Tier ทั้งหมด (ค่าบริการโครงสร้างพื้นฐาน 0 บาทในขั้นเริ่มต้น)',
    'ใช้สถาปัตยกรรม Supabase (PostgreSQL + Row Level Security + Auth + Storage + Realtime + Deno Edge Functions)',
    'ไม่เก็บ API Key ไว้ฝั่งเบราว์เซอร์ การเรียก Google Gemini API ทำงานผ่าน Supabase Edge Functions และอ่าน GEMINI_API_KEY จาก Secret ฝั่งเซิร์ฟเวอร์เท่านั้น',
    'ทุกหน้าจอรองรับ Dark Mode (.dark), ปรับขนาดตัวอักษร (--font-scale: 0.9 / 1.0 / 1.15), มี BackButton มาตรฐาน และครบ 3 สถานะ (กำลังโหลด / ว่างเปล่า / ผิดพลาด)',
  ],
}

export const OBJECTIVES: string[] = [
  'รวบรวมองค์ความรู้การปลูกพืช การให้น้ำ และปุ๋ยที่ผ่านการตรวจสอบจากผู้ดูแลระบบไว้ในคลังความรู้ (/library) พร้อมอัปเดตแบบ Realtime',
  'ช่วยให้เกษตรกรบันทึกแปลงปลูก กิจกรรมดูแล และรับการแจ้งเตือนการรดน้ำอัตโนมัติใน /garden และหน้าแรก /',
  'ให้บริการพยากรณ์อากาศ 7 วัน พร้อมระบบระบุตำแหน่ง GPS และแปลงพิกัดเป็นชื่อตำบล/อำเภอ/จังหวัดภาษาไทยโดยไม่ต้องใช้ API Key',
  'ช่วยคำนวณจำนวนต้น ปริมาณปุ๋ย และปริมาณน้ำที่ต้องใช้ (/calculator) โดยดึงค่าแนะนำจากฐานข้อมูลพืช 22 ชนิด',
  'ลดภาระการจดบันทึกการเงินด้วยระบบบัญชีครัวเรือน (/ledger) ที่มีปุ่มพูดภาษาไทยให้ AI แยกหลายรายการและตรวจยืนยันก่อนบันทึกจริง',
  'ช่วยวางแผนการทำไร่ (/planner) ประมาณการต้นทุน รายได้ และกำไรสุทธิ พร้อมสวิตช์ซ่อน/แสดงกำไรสุทธิทั้งหน้าจอและรายงานพิมพ์',
  'ประยุกต์ใช้ Google Gemini AI สำหรับแชตผู้ช่วยสวนแบบ RAG + Streaming (/chat) และวิเคราะห์รูปอาการโรคพืชพร้อมคำบรรยาย (/doctor)',
  'มีระบบตรวจสอบและอนุมัติข้อมูลโดยผู้ดูแลระบบ (/admin) พร้อมเปรียบเทียบก่อน/หลัง และบันทึกประวัติ Audit Log ใน Transaction เดียว',
]

export const TECH_STACK: TechStackItem[] = [
  {
    category: 'UI Framework',
    name: 'React + React DOM',
    version: '^19.3.1',
    role: 'พัฒนาส่วนติดต่อผู้ใช้แบบ Component-based แยกตาม Feature Module',
  },
  {
    category: 'ภาษาโปรแกรม',
    name: 'TypeScript (strict: true)',
    version: '~7.0.2',
    role: 'กำหนด Type ชัดเจนทั้ง Frontend, State และ Database Interfaces (src/types/db.ts)',
  },
  {
    category: 'Build Tool & PWA',
    name: 'Vite + vite-plugin-pwa',
    version: '^8.4.3 / ^2.0.0',
    role: 'Bundler ความเร็วสูง และสร้าง Service Worker + Web App Manifest ติดตั้งลงมือถือได้',
  },
  {
    category: 'Routing & Guards',
    name: 'react-router-dom',
    version: '^7.18.8',
    role: 'จัดการเส้นทางทั้งหมด 18 Routes พร้อม Guard (RequireAuth / RequireAdmin)',
  },
  {
    category: 'Server State & Cache',
    name: '@tanstack/react-query',
    version: '^5.108.7',
    role: 'จัดการ Query/Mutation, Caching, Refetch และเชื่อมกับ Supabase Realtime',
  },
  {
    category: 'Styling & Theme',
    name: 'Tailwind CSS (@tailwindcss/vite)',
    version: '^4.3.5',
    role: 'ออกแบบ Mobile-first Responsive, Dark Mode (.dark) และระบบปรับขนาดฟอนต์ --font-scale',
  },
  {
    category: 'Backend & Database',
    name: 'Supabase (@supabase/supabase-js)',
    version: '^2.120.1',
    role: 'Auth, PostgreSQL (22 ตาราง + RLS + RPC), Storage Buckets, Realtime และ Edge Functions',
  },
  {
    category: 'AI & Inference',
    name: 'Google Gemini API (v1beta)',
    version: 'gemini-4-hydrogen + Fallback',
    role: 'ทำงานผ่าน Edge Functions (chat, diagnose, parse-ledger) มี Fallback Chain อัตโนมัติ',
  },
  {
    category: 'Visualization & Icons',
    name: 'lucide-react, mermaid, recharts',
    version: '^1.93.0 / ^12.4.1 / ^3.11.3',
    role: 'ไอคอนมาตรฐานทั้งระบบ, แผนภาพ Mermaid แบบ Dynamic import และไลบรารีกราฟ',
  },
  {
    category: 'External Free APIs',
    name: 'Open-Meteo, OSM Nominatim, Web Speech API',
    version: 'Free / Browser Built-in',
    role: 'พยากรณ์อากาศ 7 วัน, Reverse Geocoding ชื่อไทย (1/วิ) และถอดเสียงภาษาไทย th-TH',
  },
  {
    category: 'Code Quality',
    name: 'oxlint',
    version: '^1.97.0',
    role: 'ตรวจสอบคุณภาพโค้ดและ React Hooks Rules ทั้ง 82+ ไฟล์',
  },
]

export const FOLDER_STRUCTURE = `smart-farm/
├── public/
│   ├── favicon.svg, icons.svg
│   └── report-assets/                 # SVG กราฟิกสำหรับหน้า /docs (Diagrams + Wireframes + Sources)
├── src/
│   ├── App.tsx                        # Routes ทั้ง 18 เส้นทาง, QueryClient, ThemeProvider, AuthProvider
│   ├── components/
│   │   ├── layout/                    # AppLayout, BottomNav (5 ปุ่มหลัก), ThemeContext
│   │   ├── mascot/                    # Mascot.tsx (ไอคอนผู้ช่วยมุมขวาล่าง - โหมด placeholder)
│   │   └── ui/                        # HomePage, MorePage, BackButton, PlaceholderPage
│   ├── features/                      # แยกโมดูลอิสระ: api.ts, types.ts, hooks/, components/
│   │   ├── admin/                     # AdminPage, ApprovalQueueTable, ApprovalDetailModal
│   │   ├── auth/                      # AuthPage, LoginForm, RegisterForm, ProfileView, AuthGuards
│   │   ├── calculator/                # CalculatorPage (จำนวนต้น/ปุ๋ย/คำนวณน้ำ), CropPicker
│   │   ├── chat/                      # ChatPage (RAG 3 คำแรก + 8 ประวัติ + SSE + สั่งเสียง + ล้างแชต)
│   │   ├── docs/                      # DocsPage (ศูนย์เอกสารและรายงานระบบครบ 9 หมวด + พิมพ์ PDF)
│   │   ├── garden/                    # GardenListPage, GardenFormPage, GardenDetailPage, ActivityLogForm
│   │   ├── ledger/                    # LedgerPage, VoiceEntryDialog, VoiceReviewTable
│   │   ├── library/                   # LibraryPage, PlantCard, PlantDetailPage, VarietyInfoCard
│   │   ├── planner/                   # PlannerPage (คำนวณกำไรสุทธิ + สวิตช์เปิด/ปิด + พิมพ์/คัดลอก)
│   │   ├── plantdoctor/               # PlantDoctorPage (ย่อ JPEG 1024px + อาการ + ประวัติเคส)
│   │   ├── settings/                  # SettingsPage (ธีม, ฟอนต์, โปรไฟล์, แจ้งเตือนจำลอง)
│   │   └── weather/                   # WeatherPage (7 จังหวัด + GPS + Nominatim ไทย + Open-Meteo 7 วัน)
│   ├── hooks/                         # useTheme.ts
│   ├── lib/                           # supabase.ts, weather.ts, calc.ts
│   ├── styles/                        # index.css (--font-scale, .dark, .touch-target)
│   └── types/                         # db.ts
└── supabase/
    ├── migrations/                    # 001_init.sql ถึง 006_admin_approvals.sql
    ├── seed/                          # plants.sql
    └── functions/                     # chat/, diagnose/, parse-ledger/`

export const FEATURE_MATURITY_TABLE = [
  { name: 'หน้าแรก (Home Dashboard /)', level: 'ใช้งานจริง', note: 'ผูก HomePage.tsx บน / แสดงอากาศวันนี้, เตือนรดน้ำ 2 วัน (สูงสุด 3 รายการ) และเมนูลัด 6 ปุ่ม' },
  { name: 'สมัคร / เข้าสู่ระบบ & โปรไฟล์ (/auth)', level: 'ใช้งานจริง', note: 'Supabase Auth + Trigger handle_new_user() สร้าง profiles + แปล Error ภาษาไทย' },
  { name: 'คลังความรู้พืช (/library, /library/:id)', level: 'ใช้งานจริง (Realtime)', note: 'ดึง plants, varieties, growth_stages แบบ Realtime พร้อม fallback DEMO_PLANTS เมื่อไม่มี .env' },
  { name: 'สวนของฉันและกิจกรรม (/garden/*)', level: 'ใช้งานจริง', note: 'CRUD gardens + garden_logs, ย่อรูป <=1280px เข้า garden-photos, เตือนรดน้ำค่าเริ่มต้น 2 วัน' },
  { name: 'หมอพืช AI (/doctor, /plantdoctor)', level: 'ใช้งานจริง (ผ่าน EF)', note: 'ย่อ JPEG <=1024px, ส่งรูป+อาการไป EF diagnose, กันผลว่าง และแสดงสถานะอนุมัติจากแอดมิน' },
  { name: 'แชตผู้ช่วยสวน (/chat)', level: 'ใช้งานจริง (ผ่าน EF)', note: 'RAG ค้น 3 คำแรกใน plants, ประวัติ 8 ข้อความล่าสุด, สตรีม SSE, Web Speech และล้างประวัติ' },
  { name: 'พยากรณ์อากาศ (/weather)', level: 'ใช้งานจริง (API ฟรี)', note: '7 จังหวัด + Geolocation + OSM Nominatim แปลงชื่อไทย (1/วิ + แคช) + Open-Meteo 7 วัน' },
  { name: 'เครื่องคำนวณและคำนวณน้ำ (/calculator)', level: 'ใช้งานจริง', note: 'ดึงพืชแนะนำ 22 ชนิดจาก crops, คำนวณจำนวนต้น/ปุ๋ย/น้ำ (ตัดส่วนผสมสารเคมีออกแล้ว)' },
  { name: 'บัญชีครัวเรือน + ปุ่มพูด (/ledger)', level: 'ใช้งานจริง (ผ่าน EF)', note: 'CRUD ledger_entries + Web Speech/MediaRecorder + EF parse-ledger + ตารางตรวจก่อนบันทึก' },
  { name: 'วางแผนทำไร่ (/planner)', level: 'ใช้งานจริง', note: 'ดึง varieties คำนวณทุน/รายได้/กำไรสุทธิ + สวิตช์ซ่อนกำไรสุทธิ + พิมพ์/คัดลอกรายงาน' },
  { name: 'ตั้งค่า & แจ้งเตือน (/settings)', level: 'จริง + จำลองบางส่วน', note: 'ธีม/ฟอนต์/แก้โปรไฟล์ทำงานจริง; ช่องทาง LINE/SMS บันทึกลง mock_notifications (โหมดสาธิต)' },
  { name: 'ระบบจัดการแอดมิน (/admin)', level: 'ใช้งานจริง (Realtime + RPC)', note: 'คิวอนุมัติ 3 ประเภท, Modal ดูรายละเอียด/ก่อน-หลัง, approval_logs และ process_approval()' },
  { name: 'ศูนย์เอกสารระบบ (/docs)', level: 'ใช้งานจริง', note: 'แสดงครบ 9 หมวด, Mermaid Interactive, UML/Process SVGs, Wireframes และโหมดรวมเล่มพิมพ์ PDF' },
  { name: 'มาสคอต & กราฟการเติบโต', level: 'Placeholder / ตารางรองรับ', note: 'Mascot.tsx เป็นปุ่มไอคอนมุมขวาล่าง และตาราง growth_metrics ยังไม่ได้ต่อกราฟ Recharts บน UI' },
]

export const MERMAID_OVERVIEW_ARCH = `flowchart TB
  subgraph Client["ฝั่งผู้ใช้ (Browser / Mobile PWA 375px-1440px)"]
    UI["React 19 + Tailwind CSS + Lucide Icons"]
    Router["React Router (RequireAuth / RequireAdmin)"]
    Query["TanStack Query (Cache & Realtime Sync)"]
    WebAPI["Browser APIs: Geolocation / Web Speech / MediaRecorder / Canvas"]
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

  Gemini["Google Gemini API (อ่าน GEMINI_API_KEY จาก Secret)"]

  Query --> Auth
  Query --> DB
  Query --> Storage
  RT --> Query
  WebAPI --> OpenMeteo
  WebAPI --> Nominatim
  Query --> EF
  EF --> Gemini`

export const MERMAID_DATA_FLOW = `sequenceDiagram
  actor User as ผู้ใช้
  participant FE as หน้าเว็บ (React + Canvas/Speech)
  participant DB as Supabase (Postgres/RLS/Storage)
  participant EF as Edge Function (Deno)
  participant GM as Gemini API (v1beta)

  User->>FE: ส่งคำถามแชต / รูปอาการพืช / คำพูดบัญชี
  FE->>DB: อ่านบริบท RAG / อัปโหลดรูปย่อขนาด
  FE->>EF: POST + JWT / Anon Key
  EF->>EF: ตรวจ GEMINI_API_KEY (+ JWT & Rate limit ใน parse-ledger)
  loop ลอง GEMINI_MODEL และ FALLBACK_MODELS อัตโนมัติ
    EF->>GM: generateContent / streamGenerateContent (thinkingLevel=LOW)
    GM-->>EF: SSE Stream หรือ JSON ตาม Schema
  end
  EF-->>FE: ส่งผลลัพธ์ (หรือข้อความไทยเมื่อ AI ไม่พร้อม)
  FE-->>User: แสดงผล / ให้ตรวจแก้ไขก่อนบันทึกลง DB`

export const MERMAID_ER_DIAGRAM = `erDiagram
  profiles ||--o{ gardens : "owns"
  plants ||--o{ gardens : "referenced_by_003"
  plants ||--o{ varieties : "has"
  varieties ||--o{ growth_stages : "has"
  varieties ||--o{ growth_metrics : "has"
  gardens ||--o{ garden_logs : "has"
  gardens ||--o{ reminders : "has"
  plants ||--o{ plant_diseases : "affected_by"
  diseases ||--o{ plant_diseases : "affects"
  diseases ||--o{ treatments : "treated_by"
  profiles ||--o{ diagnosis_cases : "creates"
  diagnosis_cases ||--o{ case_followups : "has"
  diagnosis_cases ||--o| kb_approved : "becomes"
  profiles ||--o{ ledger_entries : "records"
  profiles ||--o{ farm_plans : "makes"
  profiles ||--o{ chat_messages : "sends"
  profiles ||--o{ approval_logs : "audits_006"
  profiles ||--o{ mock_notifications : "receives"
  crops`

## Tech Stack (ค่าใช้จ่าย 0 บาท)

| ส่วน | เทคโนโลยี | เหตุผล |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript | AI เจนโค้ดได้แม่น build เร็ว |
| Styling | Tailwind CSS | แก้ UI เร็ว รองรับ dark mode |
| Router | React Router | |
| State/Data | TanStack Query + supabase-js | cache และ realtime ง่าย |
| กราฟ | Recharts | toggle ตัวแปรง่าย |
| PWA | vite-plugin-pwa | ติดตั้งบนมือถือได้ |
| Backend | Supabase | Postgres, Auth, Storage, Realtime, Edge Functions |
| AI | Google Gemini API (free tier) ผ่าน Edge Function | รองรับรูปภาพ |
| อากาศ | Open-Meteo | ฟรี ไม่ต้องใช้ key |
| เสียง | Web Speech API | ในเบราว์เซอร์ |
| Hosting | Vercel (Hobby) | ฟรี ขึ้นเว็บจาก GitHub อัตโนมัติ |
| Diagram | Mermaid | ใช้ใน /docs |
| ไอคอน | lucide-react | |

หมายเหตุ: เงื่อนไข free tier ของ Supabase, Vercel และ Gemini เปลี่ยนได้ ให้เช็กหน้า pricing ของแต่ละเจ้าก่อนเริ่ม โดยเฉพาะโควตาของ Gemini และการที่ Supabase ฟรีจะ pause โปรเจคเมื่อไม่ใช้งานนาน (เข้า dashboard กด restore ได้)

### โครงสร้างโฟลเดอร์
```
smart-farm/
  .env.example
  .nvmrc
  HANDOFF.md
  package.json
  vite.config.ts
  supabase/
    migrations/001_init.sql
    seed/ (plants.csv, growth_stages.csv, diseases.csv)
    functions/
      chat/index.ts
      diagnose/index.ts
  src/
    main.tsx
    App.tsx
    lib/ (supabase.ts, weather.ts, calc.ts)
    components/ (ui, layout, mascot)
    features/
      auth/ library/ garden/ plantdoctor/ chat/
      weather/ calculator/ ledger/ planner/ settings/ admin/ docs/
    hooks/
    styles/
  docs/ (ไฟล์ md ทั้งหมด)
```

### ตัวแปรสภาพแวดล้อม
`.env.example` (ขึ้น Git ได้)
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
ความลับฝั่งเซิร์ฟเวอร์ (ตั้งใน Supabase เท่านั้น ห้ามใส่ในโค้ด)
```
GEMINI_API_KEY=
```

### มาตรฐานโค้ด
- ทุกหน้ามี loading, empty และ error state
- ปุ่มสัมผัสสูงอย่างน้อย 44px
- ขนาดตัวอักษรอ้างอิงตัวแปร CSS เพื่อให้ผู้ใช้ปรับขนาดได้
- ใช้ class `dark` ของ Tailwind สำหรับโหมดมืด เก็บค่าใน localStorage และ profiles

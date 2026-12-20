## ตำราตั้งแต่ศูนย์จนขึ้นเว็บ

### ขั้น 0: บัญชีที่ต้องสมัคร (ฟรีทั้งหมด)
1. GitHub: github.com
2. Supabase: supabase.com (ล็อกอินด้วย GitHub ได้)
3. Vercel: vercel.com (ล็อกอินด้วย GitHub)
4. Google AI Studio: aistudio.google.com เพื่อรับ Gemini API key

### ขั้น 1: ติดตั้งเครื่องมือ
1. Node.js เวอร์ชัน LTS (nodejs.org) ตรวจด้วย `node -v`
2. Git ตรวจด้วย `git --version`
3. VS Code
4. Supabase CLI ติดตั้งแบบไม่ต้องใช้สิทธิ์แอดมินได้ด้วย `npx supabase --version`

### ขั้น 2: สร้างโปรเจค
```
npm create vite@latest smart-farm -- --template react-ts
cd smart-farm
npm install
npm install @supabase/supabase-js @tanstack/react-query react-router-dom recharts lucide-react mermaid
npm install -D tailwindcss @tailwindcss/vite vite-plugin-pwa
npm run dev
```
เปิด http://localhost:5173 ต้องเห็นหน้า Vite

### ขั้น 3: สร้างโปรเจค Supabase
1. New project ตั้งชื่อ smart-farm เลือก Region: Southeast Asia (Singapore) ตั้งรหัสผ่านฐานข้อมูลแล้วจดไว้
2. ไปที่ Project Settings > API คัดลอก Project URL และ anon public key
3. สร้างไฟล์ `.env` ในโฟลเดอร์โปรเจค
```
VITE_SUPABASE_URL=ใส่URL
VITE_SUPABASE_ANON_KEY=ใส่anonkey
```
4. ไปที่ SQL Editor วางโค้ดจาก `02-data-model.md` กด Run
5. ไปที่ Storage สร้าง bucket `case-photos` และ `garden-photos` ตั้งเป็น Public
6. Authentication > Providers > Email ปิด "Confirm email" ระหว่างพัฒนา จะสมัครแล้วใช้ได้ทันที

### ขั้น 4: นำข้อมูล Library เข้า
1. Table Editor > เลือกตาราง > Insert > Import data from CSV
2. ลำดับ: plants, varieties, growth_stages, growth_metrics, diseases, plant_diseases, treatments
3. ถ้า CSV ใช้ชื่อพืชแทน id ให้ให้ AI เขียนสคริปต์ seed (`supabase/seed/seed.ts`) ที่แปลงชื่อเป็น id ให้ นี่คือวิธีที่แนะนำ
4. ตรวจด้วย `select count(*) from varieties;`

### ขั้น 5: สร้างแอดมินคนแรก
1. สมัครสมาชิกผ่านหน้าเว็บตามปกติ
2. SQL Editor รัน
```
update profiles set role = 'admin' where id = (select id from auth.users where email = 'อีเมลของคุณ');
```

### ขั้น 6: ฟังก์ชัน AI (Edge Function)
```
npx supabase login
npx supabase link --project-ref รหัสโปรเจค
npx supabase secrets set GEMINI_API_KEY=คีย์ของคุณ
npx supabase functions deploy chat
npx supabase functions deploy diagnose
```
รหัสโปรเจคดูได้จาก URL ของ dashboard (ส่วนหลัง /project/)

### ขั้น 7: ขึ้นเว็บด้วย Vercel
1. `git init`, สร้าง private repo บน GitHub แล้ว `git remote add origin ...`, `git push -u origin main`
2. Vercel > Add New Project > เลือก repo
3. Environment Variables ใส่ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY`
4. Deploy จะได้ลิงก์ xxx.vercel.app ทุกครั้งที่ push ระบบ deploy ใหม่เอง
5. สร้างไฟล์ `vercel.json` เพื่อให้ React Router ใช้งานได้
```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```
6. Supabase > Authentication > URL Configuration ใส่ลิงก์ Vercel เป็น Site URL

### ขั้น 8: ทดสอบบนมือถือ
เปิดลิงก์ Vercel บน iPhone (Safari > Share > Add to Home Screen) และ Android (Chrome > Install app)

### ปัญหาที่พบบ่อย
| อาการ | สาเหตุ | วิธีแก้ |
|---|---|---|
| ดึงข้อมูลได้ array ว่าง | RLS ไม่มี policy อ่าน | ตรวจ policy ของตารางนั้น |
| เปิด /library แล้ว 404 บน Vercel | ไม่มี vercel.json | เพิ่มไฟล์ rewrite |
| ฟังก์ชัน AI ตอบ 500 | ไม่ได้ตั้ง secret | รัน secrets set ใหม่ |
| Realtime ไม่อัปเดต | ไม่ได้เพิ่มตารางเข้า publication | รัน alter publication |
| Supabase หยุดทำงาน | โปรเจคฟรีถูก pause | กด Restore ใน dashboard |

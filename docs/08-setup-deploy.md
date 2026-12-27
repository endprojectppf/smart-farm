# 08. คู่มือติดตั้ง ตั้งค่า และ Deploy (Setup & Deploy)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [8.1 ข้อกำหนดเครื่องมือและบัญชีฟรี](#81-ข้อกำหนดเครื่องมือและบัญชีฟรี)
- [8.2 การติดตั้งและรันในเครื่อง (Local)](#82-การติดตั้งและรันในเครื่อง-local)
- [8.3 การตั้งค่า Supabase (SQL, Storage, Admin)](#83-การตั้งค่า-supabase-sql-storage-admin)
- [8.4 การตั้งค่า Secret และ Deploy Edge Functions](#84-การตั้งค่า-secret-และ-deploy-edge-functions)
- [8.5 การ Deploy ขึ้น Vercel](#85-การ-deploy-ขึ้น-vercel)

---

## 8.1 ข้อกำหนดเครื่องมือและบัญชีฟรี
- **Node.js** เวอร์ชัน LTS (ดู `.nvmrc`: `22`), **Git**, และ **Supabase CLI** (`npx supabase`)
- บัญชีฟรี: GitHub, Supabase, Vercel (Hobby), Google AI Studio (สำหรับ `GEMINI_API_KEY`)

---

## 8.2 การติดตั้งและรันในเครื่อง (Local)
1. ติดตั้งแพ็กเกจ: `npm install`
2. คัดลอก `.env.example` เป็น `.env` แล้วใส่ชื่อตัวแปรต่อไปนี้ (ดูค่าจาก Supabase Dashboard > Project Settings > API):
   - `VITE_SUPABASE_URL` (ใส่เฉพาะ Project URL เช่น `https://<project-ref>.supabase.co` **ห้ามมี `/rest/v1/` ต่อท้าย**)
   - `VITE_SUPABASE_ANON_KEY` (Anon/Publishable key)
3. รันโหมดพัฒนา: `npm run dev` (เปิด `http://localhost:5173`)
4. ตรวจโค้ดและทดสอบอัตโนมัติก่อน Deploy: `npm test` → `npm run lint` → `npx tsc --noEmit` → `npm run build`

---

## 8.3 การตั้งค่า Supabase (SQL, Storage, Admin)
1. เปิด **SQL Editor** ใน Supabase Dashboard แล้วรันไฟล์ SQL ตามลำดับ:
   1. `supabase/migrations/001_init.sql`
   2. `supabase/migrations/002_fix_auth_trigger_search_path.sql`
   3. `supabase/migrations/003_garden.sql`
   4. `supabase/seed/plants.sql`
   5. `supabase/migrations/004_storage_case_photos.sql`
   6. `supabase/migrations/005_crops_calculator.sql`
   7. `supabase/migrations/006_admin_approvals.sql`
   8. `supabase/migrations/007_phase1_security_telemetry.sql` (Security RLS, Telemetry & Health RPCs)
   9. `supabase/migrations/008_phase2_gis_postgis.sql` (PostGIS & ตาราง `farm_plots`)
   10. `supabase/migrations/009_phase3_4_5_satellite_geoai.sql` (ดาวเทียม, NDVI/NDMI, GeoAI, Field Observations, Private Bucket `satellite-previews`)
   11. `supabase/migrations/010_phase6_rubber_kb.sql` (คลังความรู้พืชนำร่องยางพาราภาคใต้, ปาล์มน้ำมัน, โรคยาง และ `growth_metrics`)
   12. `supabase/migrations/011_phase8_trim_library_4_plants.sql` (คงพืชในคลังความรู้ไว้ 4 ชนิด: ยางพารา, ปาล์มน้ำมัน, ทุเรียน, มะม่วง)
   13. `supabase/migrations/012_technical_review_geoai_quality.sql` (ปิด Private Buckets `case-photos`/`garden-photos`, สิทธิ์ RPC, Baseline metadata, และคิวตรวจสอบคุณภาพ Ground Truth)
2. เปิด **Storage** ตรวจสอบ Buckets: `garden-photos` (Private ตั้งแต่ `012`), `case-photos` (Private ตั้งแต่ `012`), และ `satellite-previews` (Private — สร้างอัตโนมัติใน `009`)
3. เปิด **Authentication > Providers > Email** ปิด **Confirm email** (หากต้องการให้สมัครแล้วใช้งานได้ทันทีโดยไม่ต้องกดลิงก์ในอีเมล)
4. ตั้งแอดมินคนแรก (หลังสมัครสมาชิกผ่าน `/auth` แล้ว):
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'อีเมลของคุณ');
   ```

---

## 8.4 การตั้งค่า Secret และ Deploy Edge Functions
รันใน Terminal ที่โฟลเดอร์โปรเจกต์:
```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase secrets set GEMINI_API_KEY=<คีย์_Gemini_ของคุณ>
# (ตัวเลือกสำหรับข้อมูลดาวเทียม Sentinel-2 จริงจาก Copernicus CDSE; หากยังไม่ตั้ง ระบบรองรับโหมดสาธิตชัดเจน)
npx supabase secrets set CDSE_CLIENT_ID=<client_id> CDSE_CLIENT_SECRET=<client_secret>
npx supabase functions deploy chat
npx supabase functions deploy diagnose
npx supabase functions deploy parse-ledger
npx supabase functions deploy satellite-sync
npx supabase functions deploy geoai-analyze
```

---

## 8.5 การ Deploy ขึ้น Vercel
1. Push โค้ดขึ้น GitHub Repository (ตรวจสอบให้แน่ใจว่า `.env` ถูกกันไว้ใน `.gitignore`)
2. เข้า Vercel > **Add New Project** > เลือก repo
3. ตั้งค่า **Environment Variables** บน Vercel: `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY`
4. กด Deploy (ไฟล์ `vercel.json` มี rewrite rule รองรับ React Router แล้ว)
5. นำ URL ของ Vercel (HTTPS) ไปใส่ใน Supabase > **Authentication > URL Configuration > Site URL**

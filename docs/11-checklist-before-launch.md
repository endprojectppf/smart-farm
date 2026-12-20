# 11. เช็กลิสต์ก่อนขึ้นออนไลน์ (Pre-launch Checklist)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [11.1 ฐานข้อมูลและ Storage (Supabase)](#111-ฐานข้อมูลและ-storage-supabase)
- [11.2 Edge Functions และ AI Secrets](#112-edge-functions-และ-ai-secrets)
- [11.3 Hosting, โดเมน, HTTPS และ PWA (Vercel)](#113-hosting-โดเมน-https-และ-pwa-vercel)
- [11.4 การตรวจสอบโค้ดและความพร้อม](#114-การตรวจสอบโค้ดและความพร้อม)

---

## 11.1 ฐานข้อมูลและ Storage (Supabase)
- [ ] รันไฟล์ migration ครบทั้ง `001` ถึง `006` และ `supabase/seed/plants.sql` แล้ว
- [ ] ตรวจสอบว่า Storage Buckets `garden-photos` และ `case-photos` สร้างแล้วและตั้งเป็น **Public**
- [ ] ตั้ง `role = 'admin'` ให้บัญชีแอดมินหลักในตาราง `profiles` เรียบร้อยแล้ว
- [ ] พิจารณาเปิด **Confirm email** คืนใน Authentication > Email เมื่อพร้อมเปิดให้บุคคลทั่วไปสมัคร (เพื่อป้องกันอีเมลสแปม)
- [ ] สำรองข้อมูล (Export CSV / Database Backup) ก่อนเปิดใช้งานจริง

---

## 11.2 Edge Functions และ AI Secrets
- [ ] ตั้ง `GEMINI_API_KEY` ด้วย `npx supabase secrets set` แล้ว
- [ ] Deploy ครบทั้ง 3 ฟังก์ชัน: `chat`, `diagnose`, `parse-ledger`
- [ ] ทดสอบยิงจริงทั้ง 3 ฟังก์ชันและตรวจ Supabase Logs ว่าไม่มี Error 500/401/404

---

## 11.3 Hosting, โดเมน, HTTPS และ PWA (Vercel)
- [ ] ตั้ง `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` ใน Vercel Environment Variables แล้ว
- [ ] ตรวจสอบว่าเปิดเว็บผ่าน **HTTPS** แล้ว (จำเป็นสำหรับ Geolocation และปุ่มพูด/ไมโครโฟนบนมือถือ)
- [ ] นำ URL จริง (เช่น `https://your-app.vercel.app`) ไปใส่ใน Supabase > **Authentication > URL Configuration > Site URL** และ Redirect URLs
- [ ] ทดสอบเปิด Route ย่อยโดยตรงแล้วกด Refresh (ตรวจ `vercel.json` rewrite ไม่ให้ขึ้น 404)
- [ ] ทดสอบติดตั้งแอปลงหน้าจอมือถือ (Add to Home Screen / Install PWA)

---

## 11.4 การตรวจสอบโค้ดและความพร้อม
- [ ] รัน `npm run lint`, `npx tsc --noEmit`, `npm run build` ผ่านทั้งหมด
- [ ] ทดสอบด้วยบัญชี `user` ธรรมดาพยายามเข้า `/admin` และเรียก RPC แอดมิน (ต้องถูกปฏิเสธ)
- [ ] ปิดข้อความ Debug / Console ที่ไม่จำเป็นในฝั่ง Production (ไม่มีการพิมพ์ Key หรือข้อมูลส่วนตัว)

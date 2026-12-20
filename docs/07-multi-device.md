## ทำงานสลับเครื่อง วิทยาลัย และโน้ตบุ๊กที่บ้าน

### หลักการ
โค้ดอยู่ GitHub, ข้อมูลอยู่ Supabase, ความลับอยู่ในที่ที่คุณพกได้ จึงไม่มีอะไรติดกับเครื่องเดียว

### ตั้งค่าครั้งเดียว (ทำทั้งสองเครื่อง)
1. ติดตั้ง Node LTS, Git, VS Code ถ้าคอมวิทยาลัยลงโปรแกรมไม่ได้ ให้ข้ามไปหัวข้อ "แผนสำรอง"
2. ตั้งค่า Git
```
git config --global user.name "ชื่อ"
git config --global user.email "อีเมลGitHub"
```
3. ล็อกอิน GitHub ผ่าน VS Code (Accounts) หรือใช้ Personal Access Token
4. `git clone https://github.com/ชื่อคุณ/smart-farm.git`
5. คัดลอก `.env.example` เป็น `.env` แล้วใส่ค่าจริง
6. `npm install` แล้ว `npm run dev`

### เก็บความลับอย่างไร
- `.env` ต้องอยู่ใน `.gitignore` เสมอ
- เก็บค่า URL, anon key, Gemini key ไว้ในที่ที่เข้าได้จากทุกเครื่อง เช่น โน้ตส่วนตัวที่ล็อกรหัส หรือ password manager ฟรีอย่าง Bitwarden
- anon key ไม่ใช่ความลับสูง (เปิดเผยฝั่ง browser ได้เพราะมี RLS) แต่ Gemini key ห้ามหลุด
- บนคอมวิทยาลัย ไม่ติ๊ก "จำรหัสผ่าน" และ logout GitHub ทุกครั้ง

### กิจวัตรทุกครั้ง
เริ่มงาน
```
git pull
npm install
```
เลิกงาน
```
git add .
git commit -m "ทำอะไรไป"
git push
```
แล้วอัปเดต `HANDOFF.md` ก่อน push

### แม่แบบ HANDOFF.md
```
## Handoff วันที่ ...
- ทำเสร็จ:
- ติดอยู่:
- ต้องทำต่อเป็นอย่างแรก:
- ค่า/คำสั่งที่ต้องจำ:
```

### แผนสำรองถ้าคอมวิทยาลัยลงโปรแกรมไม่ได้หรือบล็อกเว็บ
1. **GitHub Codespaces:** กด Code > Codespaces > Create บน repo ได้ VS Code บนเบราว์เซอร์ที่มี Node พร้อมใช้ (มีโควตาฟรีรายเดือน)
2. **StackBlitz / bolt.new:** เปิด repo จาก GitHub รันได้ในเบราว์เซอร์
3. **Portable Node:** ดาวน์โหลดไฟล์ zip ของ Node ไปแตกที่ USB หรือโฟลเดอร์ผู้ใช้ ไม่ต้องใช้สิทธิ์แอดมิน
4. **แก้ผ่านเว็บ GitHub:** กดปุ่มจุด (.) บน repo เพื่อเปิด github.dev แก้ไฟล์เล็กน้อยได้ทันที

### ข้อควรระวัง
- อย่าแก้ไฟล์เดียวกันบนสองเครื่องโดยไม่ push ก่อน จะเกิด conflict
- ก่อนเปลี่ยนเครื่อง ตรวจว่า `git status` สะอาด
- สำรองไฟล์ CSV ข้อมูลพืชไว้ใน repo ที่ `supabase/seed/`
- ถ้าลืม push ที่วิทยาลัย แก้ได้ด้วยการ remote เข้าเครื่อง หรือเขียนโค้ดใหม่ จึงควร push ทุกชั่วโมง

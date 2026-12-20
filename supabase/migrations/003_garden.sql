-- เพิ่มคอลัมน์ที่จำเป็นสำหรับโมดูล garden ลงในตาราง gardens เดิม (ไม่สร้างตารางซ้ำ)
alter table public.gardens
  add column if not exists plant_id uuid references public.plants(id) on delete set null,
  add column if not exists location_note text,
  add column if not exists photo_url text;

-- นโยบาย Storage สำหรับ bucket garden-photos (ดูรูปได้ทุกคน, อัปโหลด/ลบได้เฉพาะเจ้าของโฟลเดอร์)
drop policy if exists "garden_photos_public_read" on storage.objects;
create policy "garden_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'garden-photos');

drop policy if exists "garden_photos_owner_insert" on storage.objects;
create policy "garden_photos_owner_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'garden-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "garden_photos_owner_update" on storage.objects;
create policy "garden_photos_owner_update"
  on storage.objects for update
  using (
    bucket_id = 'garden-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "garden_photos_owner_delete" on storage.objects;
create policy "garden_photos_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'garden-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

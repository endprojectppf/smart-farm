-- นโยบาย Storage สำหรับ bucket case-photos (ดูรูปได้ทุกคน, อัปโหลด/ลบได้เฉพาะเจ้าของโฟลเดอร์)
drop policy if exists "case_photos_public_read" on storage.objects;
create policy "case_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'case-photos');

drop policy if exists "case_photos_owner_insert" on storage.objects;
create policy "case_photos_owner_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'case-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "case_photos_owner_delete" on storage.objects;
create policy "case_photos_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'case-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

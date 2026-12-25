-- 第 4/4 步：Storage 存储桶与策略 —— 在第 3 步成功后执行，最后再执行 seed.sql
-- ============================================================
-- Storage 存储桶与策略
-- ============================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('activity-photos', 'activity-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('award-photos', 'award-photos', true)
on conflict (id) do nothing;

-- avatars：公开读；用户只能写自己 userId 开头的路径
drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_insert" on storage.objects;
create policy "avatars_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "avatars_update" on storage.objects;
create policy "avatars_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "avatars_delete" on storage.objects;
create policy "avatars_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- activity-photos / award-photos：公开读；登录用户按自己的 userId 目录写入
drop policy if exists "activity_photos_read" on storage.objects;
create policy "activity_photos_read" on storage.objects
  for select using (bucket_id = 'activity-photos');

drop policy if exists "activity_photos_upload" on storage.objects;
create policy "activity_photos_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'activity-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "activity_photos_delete" on storage.objects;
create policy "activity_photos_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'activity-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "award_photos_read" on storage.objects;
create policy "award_photos_read" on storage.objects
  for select using (bucket_id = 'award-photos');

drop policy if exists "award_photos_upload" on storage.objects;
create policy "award_photos_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'award-photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "award_photos_delete" on storage.objects;
create policy "award_photos_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'award-photos' and auth.uid()::text = (storage.foldername(name))[1]);

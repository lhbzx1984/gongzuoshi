-- 第 3/4 步：RLS 行级安全 —— 在第 2 步成功后执行
-- ============================================================
-- RLS 行级安全
-- ============================================================
alter table public.profiles enable row level security;
alter table public.semesters enable row level security;
alter table public.invites enable row level security;
alter table public.activities enable row level security;
alter table public.activity_photos enable row level security;
alter table public.awards enable row level security;

-- profiles：登录可读；本人可改自己；admin 可改/删全部
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.is_admin());

-- semesters：登录可读，admin 写
drop policy if exists "semesters_select" on public.semesters;
create policy "semesters_select" on public.semesters
  for select to authenticated using (true);

drop policy if exists "semesters_admin_write" on public.semesters;
create policy "semesters_admin_write" on public.semesters
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- invites：仅 admin 可直接读写（注册流程走 RPC）
drop policy if exists "invites_select_admin" on public.invites;
create policy "invites_select_admin" on public.invites
  for select to authenticated using (public.is_admin());

drop policy if exists "invites_insert_admin" on public.invites;
create policy "invites_insert_admin" on public.invites
  for insert to authenticated with check (public.is_admin());

drop policy if exists "invites_delete_admin" on public.invites;
create policy "invites_delete_admin" on public.invites
  for delete to authenticated using (public.is_admin());

drop policy if exists "invites_update_admin" on public.invites;
create policy "invites_update_admin" on public.invites
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- activities：登录可读，admin 发布/编辑/删除
drop policy if exists "activities_select" on public.activities;
create policy "activities_select" on public.activities
  for select to authenticated using (true);

drop policy if exists "activities_admin_insert" on public.activities;
create policy "activities_admin_insert" on public.activities
  for insert to authenticated with check (public.is_admin());

drop policy if exists "activities_admin_update" on public.activities;
create policy "activities_admin_update" on public.activities
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "activities_admin_delete" on public.activities;
create policy "activities_admin_delete" on public.activities
  for delete to authenticated using (public.is_admin());

-- activity_photos：登录可读；成员可上传自己的照片
drop policy if exists "activity_photos_select" on public.activity_photos;
create policy "activity_photos_select" on public.activity_photos
  for select to authenticated using (true);

drop policy if exists "activity_photos_insert" on public.activity_photos;
create policy "activity_photos_insert" on public.activity_photos
  for insert to authenticated with check (uploaded_by = auth.uid());

drop policy if exists "activity_photos_delete" on public.activity_photos;
create policy "activity_photos_delete" on public.activity_photos
  for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_admin());

-- awards：登录可读；本人可写自己的获奖；admin 可写全部
drop policy if exists "awards_select" on public.awards;
create policy "awards_select" on public.awards
  for select to authenticated using (true);

drop policy if exists "awards_insert" on public.awards;
create policy "awards_insert" on public.awards
  for insert to authenticated with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "awards_update" on public.awards;
create policy "awards_update" on public.awards
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "awards_delete" on public.awards;
create policy "awards_delete" on public.awards
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());


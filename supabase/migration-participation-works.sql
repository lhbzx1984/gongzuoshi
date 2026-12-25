-- ============================================================
-- 功能升级：活动报名 + 作品集 + 统计支持
-- 在 Supabase SQL Editor（rcpucmwefklfabfddbmn 项目）中执行一次
-- ============================================================

-- ---------- 活动报名表 ----------
create table if not exists public.activity_participants (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (activity_id, user_id)
);

create index if not exists idx_participants_activity on public.activity_participants(activity_id);
create index if not exists idx_participants_user on public.activity_participants(user_id);

alter table public.activity_participants enable row level security;

drop policy if exists "participants_select" on public.activity_participants;
create policy "participants_select" on public.activity_participants
  for select to authenticated using (true);

drop policy if exists "participants_insert" on public.activity_participants;
create policy "participants_insert" on public.activity_participants
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "participants_delete" on public.activity_participants;
create policy "participants_delete" on public.activity_participants
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------- 作品表 ----------
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  image_url text,
  link text,
  semester_id uuid references public.semesters(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_works_user on public.works(user_id);

alter table public.works enable row level security;

drop policy if exists "works_select" on public.works;
create policy "works_select" on public.works
  for select to authenticated using (true);

drop policy if exists "works_insert" on public.works;
create policy "works_insert" on public.works
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "works_update" on public.works;
create policy "works_update" on public.works
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "works_delete" on public.works;
create policy "works_delete" on public.works
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------- 作品存储桶 ----------
insert into storage.buckets (id, name, public)
values ('works', 'works', true)
on conflict (id) do nothing;

drop policy if exists "works_read" on storage.objects;
create policy "works_read" on storage.objects
  for select using (bucket_id = 'works');

drop policy if exists "works_upload" on storage.objects;
create policy "works_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'works' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "works_update" on storage.objects;
create policy "works_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'works' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "works_delete" on storage.objects;
create policy "works_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'works' and auth.uid()::text = (storage.foldername(name))[1]);

-- ---------- 活动类型（活动 / 竞赛） ----------
alter table public.activities
  add column if not exists type text not null default '活动';

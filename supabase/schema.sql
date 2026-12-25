-- ============================================================
-- Weave Lab 智能服务实验室管理系统 - 数据库初始化脚本
-- 在 Supabase Dashboard → SQL Editor 中执行本文件
-- ============================================================

-- ---------- 学期 ----------
create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- 人员档案 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  student_no text,
  birth_date date,
  major text,
  grade text,
  class text,
  enrollment_status text not null default '在读',
  skills text[] not null default '{}',
  avatar_url text,
  current_semester_id uuid references public.semesters(id) on delete set null,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 邀请码（时间段内通用，窗口内多人可领） ----------
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_by uuid references public.profiles(id) on delete set null,
  starts_at timestamptz not null default now(),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  used_count integer not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- 领取记录：谁在什么时间用了哪个码
create table if not exists public.invite_redemptions (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now()
);

-- ---------- 工作室活动 ----------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  activity_date date,
  location text,
  semester_id uuid references public.semesters(id) on delete set null,
  cover_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_photos (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  image_url text not null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 获奖 ----------
create table if not exists public.awards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  level text not null default '校级' check (level in ('国家级', '省级', '市级', '校级')),
  award_date date,
  semester_id uuid references public.semesters(id) on delete set null,
  description text,
  photo_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_semester on public.activities(semester_id);
create index if not exists idx_activity_photos_activity on public.activity_photos(activity_id);
create index if not exists idx_awards_user on public.awards(user_id);
create index if not exists idx_awards_semester on public.awards(semester_id);

-- ============================================================
-- 函数
-- ============================================================

-- 管理员判断（安全定义者，避免 RLS 递归）
create or replace function public.is_admin()
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 新用户自动建档
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 防止普通用户自行提权
-- 放行条件：管理员操作 / consume_invite 内部标记 / SQL Editor 直连（session_user = postgres）
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role <> old.role
     and not public.is_admin()
     and coalesce(current_setting('app.bypass_role_guard', true), 'off') <> 'on'
     and session_user <> 'postgres'
  then
    raise exception '无权修改用户角色';
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_update on public.profiles;
create trigger on_profile_update
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- 自动维护 updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_profiles_updated_at on public.profiles;
create trigger on_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 校验邀请码（注册页匿名调用）：只看时间窗，不再限制一次一用
create or replace function public.validate_invite(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  inv public.invites%rowtype;
begin
  select * into inv from public.invites where code = p_code limit 1;
  if not found then
    return jsonb_build_object('valid', false, 'reason', '邀请码不存在');
  end if;
  if inv.starts_at is not null and inv.starts_at > now() then
    return jsonb_build_object('valid', false, 'reason', '邀请码尚未到生效时间');
  end if;
  if inv.expires_at is not null and inv.expires_at < now() then
    return jsonb_build_object('valid', false, 'reason', '邀请码已过期');
  end if;
  return jsonb_build_object('valid', true, 'role', inv.role);
end;
$$;

-- 消费邀请码：窗口内每个登录用户可领取一次，写入角色并记录领取
create or replace function public.consume_invite(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  inv public.invites%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', '请先登录');
  end if;
  select * into inv from public.invites where code = p_code limit 1
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', '邀请码不存在');
  end if;
  if inv.starts_at is not null and inv.starts_at > now() then
    return jsonb_build_object('ok', false, 'reason', '邀请码尚未到生效时间');
  end if;
  if inv.expires_at is not null and inv.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', '邀请码已过期');
  end if;
  if not exists (
    select 1 from public.invite_redemptions
    where invite_id = inv.id and user_id = auth.uid()
  ) then
    insert into public.invite_redemptions (invite_id, user_id)
    values (inv.id, auth.uid());
    update public.invites
      set used_count = used_count + 1, used_by = auth.uid(), used_at = now()
      where id = inv.id;
  end if;
  perform set_config('app.bypass_role_guard', 'on', true);
  update public.profiles set role = inv.role where id = auth.uid();
  return jsonb_build_object('ok', true, 'role', inv.role);
end;
$$;

grant execute on function public.validate_invite(text) to anon, authenticated;
grant execute on function public.consume_invite(text) to authenticated;
grant execute on function public.is_admin() to authenticated;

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

-- ---------- 学生积分制度（规则可调，触发器自动发分） ----------

-- ---------- 积分规则（管理台可调） ----------
create table if not exists public.point_rules (
  key text primary key,
  points integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.point_rules (key, points) values
  ('activity_join', 2),    -- 参加一场活动
  ('competition_join', 5), -- 参加一场竞赛
  ('award_school', 2),     -- 校级奖
  ('award_city', 4),       -- 市级奖
  ('award_province', 6),   -- 省级奖
  ('award_national', 10)   -- 国家级奖
on conflict (key) do nothing;

alter table public.point_rules enable row level security;

drop policy if exists "point_rules_select" on public.point_rules;
create policy "point_rules_select" on public.point_rules
  for select to authenticated using (true);

drop policy if exists "point_rules_update" on public.point_rules;
create policy "point_rules_update" on public.point_rules
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- 积分流水（自动写入，学生只读） ----------
create table if not exists public.point_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null,
  category text not null check (category in ('活动', '竞赛', '获奖')),
  reason text not null,
  source_type text not null,
  source_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, source_type, source_id)
);

create index if not exists idx_point_records_user on public.point_records(user_id);

alter table public.point_records enable row level security;

drop policy if exists "point_records_select" on public.point_records;
create policy "point_records_select" on public.point_records
  for select to authenticated using (true);

-- ---------- 发分触发器：参加活动 / 竞赛 ----------
create or replace function public.points_on_participate()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  pts integer;
  cat text;
  atype text;
  atitle text;
begin
  select coalesce(type, '活动'), title into atype, atitle
  from public.activities where id = new.activity_id;
  if atype = '竞赛' then
    select points into pts from public.point_rules where key = 'competition_join';
    cat := '竞赛';
  else
    select points into pts from public.point_rules where key = 'activity_join';
    cat := '活动';
  end if;
  if coalesce(pts, 0) > 0 then
    insert into public.point_records (user_id, points, category, reason, source_type, source_id)
    values (
      new.user_id, pts, cat,
      (case when atype = '竞赛' then '参加竞赛：' else '参加活动：' end) || atitle,
      'activity', new.activity_id
    )
    on conflict (user_id, source_type, source_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.points_revoke_participation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  delete from public.point_records
  where user_id = old.user_id and source_type = 'activity' and source_id = old.activity_id;
  return old;
end;
$$;

drop trigger if exists on_participant_points on public.activity_participants;
create trigger on_participant_points
  after insert on public.activity_participants
  for each row execute function public.points_on_participate();

drop trigger if exists on_participant_points_revoke on public.activity_participants;
create trigger on_participant_points_revoke
  after delete on public.activity_participants
  for each row execute function public.points_revoke_participation();

-- ---------- 发分触发器：获奖（按级别） ----------
create or replace function public.points_on_award()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  pts integer;
begin
  select points into pts from public.point_rules
  where key = 'award_' || (
    case new.level
      when '国家级' then 'national'
      when '省级' then 'province'
      when '市级' then 'city'
      else 'school'
    end
  );
  if coalesce(pts, 0) > 0 then
    insert into public.point_records (user_id, points, category, reason, source_type, source_id)
    values (new.user_id, pts, '获奖', '获奖（' || new.level || '）：' || new.title, 'award', new.id)
    on conflict (user_id, source_type, source_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.points_revoke_award()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  delete from public.point_records
  where user_id = old.user_id and source_type = 'award' and source_id = old.id;
  return old;
end;
$$;

drop trigger if exists on_award_points on public.awards;
create trigger on_award_points
  after insert on public.awards
  for each row execute function public.points_on_award();

drop trigger if exists on_award_points_revoke on public.awards;
create trigger on_award_points_revoke
  after delete on public.awards
  for each row execute function public.points_revoke_award();

-- ---------- 存量数据回填（已有报名与获奖补发积分） ----------
insert into public.point_records (user_id, points, category, reason, source_type, source_id)
select
  p.user_id,
  r.points,
  case when coalesce(a.type, '活动') = '竞赛' then '竞赛' else '活动' end,
  (case when coalesce(a.type, '活动') = '竞赛' then '参加竞赛：' else '参加活动：' end) || a.title,
  'activity',
  a.id
from public.activity_participants p
join public.activities a on a.id = p.activity_id
join public.point_rules r on r.key = case when coalesce(a.type, '活动') = '竞赛' then 'competition_join' else 'activity_join' end
on conflict (user_id, source_type, source_id) do nothing;

insert into public.point_records (user_id, points, category, reason, source_type, source_id)
select
  aw.user_id,
  r.points,
  '获奖',
  '获奖（' || aw.level || '）：' || aw.title,
  'award',
  aw.id
from public.awards aw
join public.point_rules r on r.key = 'award_' || (
  case aw.level
    when '国家级' then 'national'
    when '省级' then 'province'
    when '市级' then 'city'
    else 'school'
  end
)
on conflict (user_id, source_type, source_id) do nothing;

-- 刷新 PostgREST schema 缓存
notify pgrst, 'reload schema';

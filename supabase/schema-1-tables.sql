-- 第 1/4 步：建表与索引 —— 先单独执行本段，成功后再执行 2/4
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

-- ---------- 邀请码 ----------
create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_by uuid references public.profiles(id) on delete set null,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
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


-- ============================================================
-- 功能升级：学生积分制度
-- 参加活动/竞赛、获奖自动发分；规则值在管理台可调
-- 在 Supabase SQL Editor（rcpucmwefklfabfddbmn 项目）中执行一次
-- ============================================================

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

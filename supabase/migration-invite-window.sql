-- ============================================================
-- 功能升级：邀请码改为「时间段内通用」
-- 一个邀请码在生效时间段内可被多人使用（不再一人一码）
-- 在 Supabase SQL Editor（rcpucmwefklfabfddbmn 项目）中执行一次
-- ============================================================

-- 新增：生效开始时间（与 expires_at 组成时间段）
alter table public.invites
  add column if not exists starts_at timestamptz not null default now();

-- 新增：累计使用次数（旧数据保留原语义）
alter table public.invites
  add column if not exists used_count integer not null default 0;

-- 旧单次使用记录折算为次数
update public.invites set used_count = 1 where used_count = 0 and used_by is not null;

-- 领取记录：谁在什么时间用了哪个码
create table if not exists public.invite_redemptions (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now()
);

alter table public.invite_redemptions enable row level security;

drop policy if exists "invite_redemptions_select" on public.invite_redemptions;
create policy "invite_redemptions_select" on public.invite_redemptions
  for select to authenticated using (true);

drop policy if exists "invite_redemptions_insert" on public.invite_redemptions;
create policy "invite_redemptions_insert" on public.invite_redemptions
  for insert to authenticated with check (auth.uid() = user_id);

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
  -- 同一用户对同一码只记一次（重复调用幂等）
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

-- 刷新 PostgREST schema 缓存
notify pgrst, 'reload schema';

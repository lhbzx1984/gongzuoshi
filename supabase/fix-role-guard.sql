-- ============================================================
-- 修复补丁：角色保护触发器误拦邀请码提权
-- 在 Supabase SQL Editor 中执行一次即可
-- ============================================================

-- 1) 触发器增加放行条件：
--    管理员操作 / consume_invite 内部绕过标记 / SQL Editor 直连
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

-- 2) consume_invite 消费邀请码时设置事务级绕过标记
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
  select * into inv from public.invites
  where code = p_code and used_by is null limit 1
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', '邀请码不存在或已被使用');
  end if;
  if inv.expires_at is not null and inv.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', '邀请码已过期');
  end if;
  update public.invites set used_by = auth.uid(), used_at = now() where id = inv.id;
  perform set_config('app.bypass_role_guard', 'on', true);
  update public.profiles set role = inv.role where id = auth.uid();
  return jsonb_build_object('ok', true, 'role', inv.role);
end;
$$;

-- 3) 直接把指定账号提权为管理员（双保险，执行后立即生效）
--    ⚠️ 确认邮箱无误！
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and u.email = 'admin.studio2026@gmail.com'
  and p.role <> 'admin';

-- 4) 标记引导邀请码已使用（避免被他人复用）
update public.invites
set used_at = now()
where code = 'ADMIN-BOOTSTRAP-2026'
  and used_at is null
  and exists (
    select 1 from public.profiles p
    join auth.users u on u.id = p.id
    where p.role = 'admin' and u.email = 'admin.studio2026@gmail.com'
  );

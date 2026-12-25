-- 第 2/4 步：函数与触发器 —— 在第 1 步成功后执行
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
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role <> old.role and not public.is_admin() then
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

-- 校验邀请码（注册页匿名调用）
create or replace function public.validate_invite(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  inv public.invites%rowtype;
begin
  select * into inv from public.invites
  where code = p_code and used_by is null limit 1;
  if not found then
    return jsonb_build_object('valid', false, 'reason', '邀请码不存在或已被使用');
  end if;
  if inv.expires_at is not null and inv.expires_at < now() then
    return jsonb_build_object('valid', false, 'reason', '邀请码已过期');
  end if;
  return jsonb_build_object('valid', true, 'role', inv.role);
end;
$$;

-- 消费邀请码：标记已使用，并给当前用户写入角色（注册后调用）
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
  update public.profiles set role = inv.role where id = auth.uid();
  return jsonb_build_object('ok', true, 'role', inv.role);
end;
$$;

grant execute on function public.validate_invite(text) to anon, authenticated;
grant execute on function public.consume_invite(text) to authenticated;
grant execute on function public.is_admin() to authenticated;


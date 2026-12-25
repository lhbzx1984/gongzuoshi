-- ============================================================
-- 功能升级：学员个人设置（大模型对接 + 邮箱发送参数）
-- 在 Supabase SQL Editor（rcpucmwefklfabfddbmn 项目）中执行一次
-- ============================================================

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  -- 大模型三要素（OpenAI 兼容接口）
  llm_base_url text not null default '',
  llm_model_id text not null default '',
  llm_api_key text not null default '',
  -- 邮箱发送参数（SMTP）
  smtp_host text not null default '',
  smtp_port integer not null default 465,
  smtp_user text not null default '',
  smtp_pass text not null default '',
  smtp_from text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own" on public.user_settings
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own" on public.user_settings
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own" on public.user_settings
  for delete to authenticated
  using (auth.uid() = user_id);

-- 刷新 PostgREST schema 缓存，避免 "not found in the schema cache" 报错
notify pgrst, 'reload schema';

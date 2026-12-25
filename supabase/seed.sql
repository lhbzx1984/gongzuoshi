-- ============================================================
-- Weave Lab 智能服务实验室管理系统 - 初始数据
-- 在 schema.sql 执行完成后，于 Supabase SQL Editor 执行本文件
-- ============================================================

-- 初始学期（按需修改）
insert into public.semesters (name, start_date, end_date, is_current)
values
  ('2025-2026-1', '2025-09-01', '2026-01-31', false),
  ('2025-2026-2', '2026-02-23', '2026-07-10', true)
on conflict (name) do nothing;

-- 引导邀请码：第一位注册者使用此码将自动成为管理员
-- ⚠️ 请改成你自己的私有邀请码，并在使用后立即在后台将其删除或让其过期
insert into public.invites (code, role)
values ('ADMIN-BOOTSTRAP-2026', 'admin')
on conflict (code) do nothing;

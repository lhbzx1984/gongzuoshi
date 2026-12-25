-- 简历自定义模板桶：管理员可上传 HTML 模板，登录用户可浏览/选用
insert into storage.buckets (id, name, public)
values ('resume-templates', 'resume-templates', true)
on conflict (id) do nothing;

-- 登录用户可列出/读取模板
drop policy if exists "resume_templates_read" on storage.objects;
create policy "resume_templates_read"
  for select to authenticated
  using (bucket_id = 'resume-templates');

-- 仅管理员可上传模板
drop policy if exists "resume_templates_insert" on storage.objects;
create policy "resume_templates_insert"
  for insert to authenticated
  with check (bucket_id = 'resume-templates' and public.is_admin());

-- 仅管理员可更新/删除模板
drop policy if exists "resume_templates_update" on storage.objects;
create policy "resume_templates_update"
  for update to authenticated
  using (bucket_id = 'resume-templates' and public.is_admin());

drop policy if exists "resume_templates_delete" on storage.objects;
create policy "resume_templates_delete"
  for delete to authenticated
  using (bucket_id = 'resume-templates' and public.is_admin());

notify pgrst, 'reload schema';

-- ============================================================
-- 表级授权补丁（在 schema.sql 之后执行一次）
-- 背景：RLS 策略只决定“谁能看/写”，还需先 GRANT 角色权限
-- 匿名（anon）：只能读 5 张公示表；authenticated：可增删改
-- admin_user 不对匿名开放
-- ============================================================

grant usage on schema public to anon, authenticated;

-- 匿名只读（不含 admin_user）
grant select on public.recycle_record to anon;
grant select on public.donate_batch to anon;
grant select on public.help_target to anon;
grant select on public.sys_config to anon;
grant select on public.operate_log to anon;

-- 登录账号可读写
grant select, insert, update, delete on public.recycle_record to authenticated;
grant select, insert, update, delete on public.donate_batch to authenticated;
grant select, insert, update, delete on public.help_target to authenticated;
grant select, insert, update, delete on public.sys_config to authenticated;
grant select, insert, update, delete on public.operate_log to authenticated;
grant select, insert, update, delete on public.admin_user to authenticated;

-- 函数执行权限
grant execute on function public.price_of(text) to anon, authenticated;
grant execute on function public.get_recycle_summary() to anon, authenticated;

-- 后续新建表也自动沿用同样授权
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

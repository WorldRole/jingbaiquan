-- ============================================================
-- 京百泉 · 爱心回收公益公示平台 · Supabase 初始化脚本
-- 用法：Supabase 控制台 → SQL Editor → 整段粘贴执行
-- 单价口径（与前端 PRICE_TABLE 一致）：
--   6.8L 0.108 元/桶 · 15L 0.198 元/桶 · 16.8L 0.216 元/桶
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- 1. 回收登记台账 ----------
create table if not exists public.recycle_record (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('person','enterprise','individual','institution')),
  name        text not null,
  masked      boolean not null default false,
  phone       text not null,
  spec        text not null check (spec in ('6.8L','15L','16.8L')),
  buckets     integer not null check (buckets > 0),
  record_date date not null default current_date,
  record_time text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists idx_record_date on public.recycle_record (record_date desc);
create index if not exists idx_record_kind on public.recycle_record (kind);
create index if not exists idx_record_name on public.recycle_record (name);

-- ---------- 2. 捐赠批次 ----------
create table if not exists public.donate_batch (
  id         uuid primary key default gen_random_uuid(),
  batch_date date not null default current_date,
  items      jsonb not null default '{"6.8L":0,"15L":0,"16.8L":0}'::jsonb,
  org        text not null default '',
  note       text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_batch_date on public.donate_batch (batch_date desc);

-- ---------- 3. 帮扶对象 ----------
create table if not exists public.help_target (
  id          uuid primary key default gen_random_uuid(),
  code        text not null default '',
  region      text not null,
  status      text not null default 'wait' check (status in ('wait','done')),
  description text not null default '',
  amount      numeric(12,2) not null default 0 check (amount >= 0),
  source      text not null default '',
  public_date text not null default '待公示',
  created_at  timestamptz not null default now()
);

-- ---------- 4. 系统配置（计提比例 / 台账历史存量） ----------
create table if not exists public.sys_config (
  key   text primary key,
  value jsonb not null
);

insert into public.sys_config (key, value) values
  ('rate_raise',      '3'::jsonb),
  ('rate_mgmt',       '10'::jsonb),
  ('buckets_by_spec', '{"6.8L":1700,"15L":1100,"16.8L":1150}'::jsonb)
on conflict (key) do nothing;

-- ---------- 5. 操作日志 ----------
create table if not exists public.operate_log (
  id         bigserial primary key,
  action     text not null,
  detail     text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_log_time on public.operate_log (created_at desc);

-- ---------- 6. 后台账号（记录用，密码哈希不参与鉴权） ----------
create table if not exists public.admin_user (
  id         uuid primary key default gen_random_uuid(),
  username   text unique not null,
  pwd_hash   text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 单价函数（与前端 PRICE_TABLE 严格一致）
-- ============================================================
create or replace function public.price_of(p_spec text)
returns numeric
language sql
immutable
as $$
  select (case p_spec
            when '6.8L'  then 0.108
            when '15L'   then 0.198
            when '16.8L' then 0.216
            else 0
          end)::numeric;
$$;

-- ============================================================
-- 汇总口径（与前端 getSummary() 完全一致）
--   累计募集善款 = 各批次各规格桶数 × 单价 求和
--   累计回收桶数 = 台账历史存量 + 榜单实时记录
--   结余桶数     = 累计回收 − 批次已入账
--   待入账善款   = Σ(结余桶 × 单价)
--   参与人数     = 企业/个体/单位同名合并；个人按记录独立
-- ============================================================
create or replace function public.get_recycle_summary()
returns jsonb
language sql
security definer
set search_path = public
as $$
with specs(spec) as (
  select unnest(array['6.8L','15L','16.8L'])
),
board_spec as (
  select r.spec, coalesce(sum(r.buckets), 0)::numeric as buckets
  from public.recycle_record r
  group by r.spec
),
batch_spec as (
  select s.spec,
         coalesce(sum(coalesce((b.items->>s.spec)::numeric, 0)), 0)::numeric as buckets
  from public.donate_batch b cross join specs s
  group by s.spec
),
ledger as (
  select coalesce((select value from public.sys_config where key = 'buckets_by_spec'),
                  '{}'::jsonb) as v
),
calc as (
  select
    s.spec,
    coalesce((select buckets from board_spec x where x.spec = s.spec), 0) as board_bq,
    coalesce((select buckets from batch_spec x where x.spec = s.spec), 0) as batch_bq,
    coalesce(((select v from ledger l)->>s.spec)::numeric, 0)            as ledger_bq
  from specs s
),
calc2 as (
  select spec, board_bq, batch_bq, ledger_bq,
         ledger_bq + board_bq                       as recv_bq,
         greatest(ledger_bq + board_bq - batch_bq, 0) as left_bq
  from calc
),
agg_spec as (
  select
    jsonb_object_agg(spec, board_bq) as spec_tot,
    jsonb_object_agg(spec, recv_bq)  as recv_spec,
    jsonb_object_agg(spec, left_bq)  as left_spec,
    coalesce(sum(board_bq), 0) as board_total,
    coalesce(sum(recv_bq), 0)  as recv_total,
    coalesce(sum(left_bq), 0)  as left_total,
    coalesce(sum(left_bq * public.price_of(spec)), 0) as unredeemed
  from calc2
),
redeemed as (
  select coalesce(sum(coalesce((b.items->>s.spec)::numeric, 0) * public.price_of(s.spec)), 0) as v
  from public.donate_batch b cross join specs s
),
donated as (
  select coalesce(sum(amount), 0) as v from public.help_target where status = 'done'
),
people as (
  select count(distinct (
    case when kind in ('enterprise','individual','institution')
         then kind || '|' || name
         else 'p|' || id::text
    end)) as v
  from public.recycle_record
),
rec_cnt as (
  select count(*) as v from public.recycle_record
)
select jsonb_build_object(
  'specTot',      a.spec_tot,
  'recvSpec',     a.recv_spec,
  'leftSpec',     a.left_spec,
  'boardBuckets', a.board_total,
  'recvBuckets',  a.recv_total,
  'leftBuckets',  a.left_total,
  'redeemed',     round(r.v, 2),
  'unredeemed',   round(a.unredeemed, 2),
  'donated',      round(d.v, 2),
  'undonated',    round(greatest(r.v - d.v, 0), 2),
  'totalTimes',   c.v,
  'totalPeople',  p.v,
  'rateRaise',    coalesce((select value from public.sys_config where key = 'rate_raise'), '3'::jsonb),
  'rateMgmt',     coalesce((select value from public.sys_config where key = 'rate_mgmt'), '10'::jsonb)
)
from agg_spec a
cross join redeemed r
cross join donated d
cross join people p
cross join rec_cnt c;
$$;

-- ============================================================
-- 权限（RLS）
--   公示数据：所有人可读
--   写操作：仅登录后台的账号（Supabase Auth）可写
--   匿名用户不开放任何写入
-- ============================================================
alter table public.recycle_record enable row level security;
alter table public.donate_batch  enable row level security;
alter table public.help_target   enable row level security;
alter table public.sys_config    enable row level security;
alter table public.operate_log   enable row level security;
alter table public.admin_user    enable row level security;

drop policy if exists "公示可读-登记" on public.recycle_record;
create policy "公示可读-登记" on public.recycle_record for select to anon, authenticated using (true);
drop policy if exists "后台可写-登记" on public.recycle_record;
create policy "后台可写-登记" on public.recycle_record for all to authenticated using (true) with check (true);

drop policy if exists "公示可读-批次" on public.donate_batch;
create policy "公示可读-批次" on public.donate_batch for select to anon, authenticated using (true);
drop policy if exists "后台可写-批次" on public.donate_batch;
create policy "后台可写-批次" on public.donate_batch for all to authenticated using (true) with check (true);

drop policy if exists "公示可读-帮扶" on public.help_target;
create policy "公示可读-帮扶" on public.help_target for select to anon, authenticated using (true);
drop policy if exists "后台可写-帮扶" on public.help_target;
create policy "后台可写-帮扶" on public.help_target for all to authenticated using (true) with check (true);

drop policy if exists "公示可读-配置" on public.sys_config;
create policy "公示可读-配置" on public.sys_config for select to anon, authenticated using (true);
drop policy if exists "后台可写-配置" on public.sys_config;
create policy "后台可写-配置" on public.sys_config for all to authenticated using (true) with check (true);

drop policy if exists "公示可读-日志" on public.operate_log;
create policy "公示可读-日志" on public.operate_log for select to anon, authenticated using (true);
drop policy if exists "后台可写-日志" on public.operate_log;
create policy "后台可写-日志" on public.operate_log for all to authenticated using (true) with check (true);

drop policy if exists "后台可读-账号" on public.admin_user;
create policy "后台可读-账号" on public.admin_user for all to authenticated using (true) with check (true);

-- ============================================================
-- 演示种子（可选，不需要可整段删除）
-- ============================================================
insert into public.recycle_record (kind, name, masked, phone, spec, buckets, record_date, record_time) values
  ('enterprise',  '福聚成餐饮有限公司', false, '13811230001', '16.8L', 156, '2026-11-27', '11-27 09:30'),
  ('institution', '区图书馆',           false, '13811230010', '15L',    88, '2026-11-27', '11-27 09:05'),
  ('person',      '张先生',             false, '13811234567', '15L',   128, '2026-11-27', '11-27 09:12');

insert into public.donate_batch (batch_date, items, org, note) values
  ('2026-11-20', '{"6.8L":500,"15L":400,"16.8L":300}'::jsonb, '区红十字会', '困难家庭生活补助与物资帮扶'),
  ('2026-11-08', '{"6.8L":450,"15L":350,"16.8L":250}'::jsonb, '合作爱心公益组织', '单亲家庭及残障家庭生活补贴');

insert into public.help_target (code, region, status, description, amount, source, public_date) values
  ('A-2026-003', '北京密云 · 某高龄家庭', 'wait', '两位老人年事已高，无稳定收入，待本批次善款汇总后统一发放生活补助。', 600, '第三批次爱心善款', '待公示'),
  ('A-2026-002', '河北 · 某残障家庭',     'done', '家中主要成员残障，子女在读，本次帮扶用于子女学习用品与基本生活补贴。', 500, '第二批次爱心善款', '2026-11-20');

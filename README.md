# 京百泉 · 爱心回收公益公示平台

空桶回收变现阶段，总量直接挂到「爱心回收」公益公示 H5。纯静态站点，Vercel 导入即自动部署；数据层可选 Supabase。

## 文件结构

```
.
├── index.html              # 公示页（首页 / 爱心榜 / 捐赠公示 / 项目说明）
├── app.js                  # 公示页逻辑（汇总口径、榜单合并、实时渲染、成本板块）
├── admin.html              # 后台管理（看板 / 台账 / 帮扶 / 批次 / 成本 / 日志）
├── supabase/
│   ├── config.js           # 连接配置（本地自带，不进仓库）
│   ├── config.example.js   # 配置模板
│   ├── client.js           # 纯 fetch 接口层，暴露 window.AXH_SB
│   ├── boot.js             # 公示页后端引导（未配置时自动跳过）
│   ├── schema.sql          # 建表 + 汇总函数 + RLS
│   └── README.md           # 数据库接入说明
└── vercel.json
```

## 两种运行模式（自动切换，无需改代码）

| | 演示模式 | 在线模式 |
| --- | --- | --- |
| 触发条件 | `supabase/config.js` 里 url / anonKey 为空 | 填入有效的 Project URL + anonKey |
| 数据存储 | 浏览器 localStorage | Supabase Postgres |
| 后台登录 | 密码 `8888` | Supabase Auth 邮箱 + 密码 |
| 多人共享 | 不支持，各自看自己的 | 支持，所有人看到同一份公示 |
| 数据自动刷新 | 每 9 秒模拟一条（仅演示） | 每 60 秒从后端同步，切回前台立即刷新 |

填充 `supabase/config.js` 后无需改任何页面代码，刷新即进入在线模式。

## 统计口径（前后台与数据库函数三处一致）

| 指标 | 口径 |
| --- | --- |
| 累计募集善款 | 各批次各规格桶数 × 单价求和 |
| 待入账善款 | Σ(结余桶 × 单价)，结余桶 = 累计回收 − 批次已入账 |
| 累计已帮扶支出 | 状态为“已拨付”的帮扶对象金额合计 |
| 待帮扶结余 | 累计募集 − 已帮扶 |
| 参与人数 / 人次 | 企业、个体、单位同名合并；个人按记录独立计次 |

单价表（`PRICE_TABLE`）：6.8L 0.108 元/桶、15L 0.198 元/桶、16.8L 0.216 元/桶。
修改单价需同时改 `app.js` 的 `PRICE_TABLE`、`admin.html` 的 `PRICE_TABLE`、`schema.sql` 的 `price_of()`。

## 上线步骤

1. **建库**（在线模式必需）：Supabase 新建项目 → SQL Editor 执行 `supabase/schema.sql` → Authentication → Users 建管理员账号。
2. **填配置**：`supabase/config.js` 填入 Project URL 与 anon key（参考 `config.example.js`）。
3. **上 Vercel**：https://vercel.com/new → 导入本仓库 → Framework 选 Other，Build/Output 留空 → Deploy。
4. **访问**：公示页 `https://你的域名/`；后台 `https://你的域名/admin.html`。

以后每次 push 到 `main`，Vercel 自动重新部署。

## 权限模型

- 匿名用户只能读公示数据（登记 / 批次 / 帮扶 / 配置 / 日志），不能写任何表。
- 只有 Supabase Auth 登录后的账号可增删改。
- 因此后台在在线模式下必须邮箱 + 密码登录，演示密码 8888 仅在演示模式生效。

## 备注

- 页面依赖外部字体与桶图 CDN，国内访问建议下载到本地 `assets/` 后改引用。
- Vercel / Supabase 海外免费域名无法国内 ICP 备案，微信内打开可能出现风险提示，正式推广建议用已备案域名。
- Supabase 免费版：数据库 500 MB、月出流量 5 GB、50,000 MAU；连续 7 天无请求会休眠，首次访问自动唤醒。

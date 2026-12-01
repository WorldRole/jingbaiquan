# 京百泉 · 爱心回收公益公示平台

空桶回收变现阶段，总量直接挂到「爱心回收」公益公示 H5。纯静态站点，无需后端即可运行，Vercel 导入仓库即自动部署。

## 文件结构

```
.
├── index.html    # 公示页（首页 / 爱心榜 / 捐赠公示 / 项目说明 四视图）
├── app.js        # 公示页逻辑（汇总口径、榜单合并、实时推送、成本板块）
└── admin.html    # 后台管理面板（看板 / 台账 / 帮扶 / 批次 / 成本 / 日志）
```

## 页面说明

- **index.html**：移动端 H5，四视图切换。数据源优先读 localStorage 键 `axh_admin_state_v1`（由 admin.html 写入），无则用内置演示种子。
- **admin.html**：默认密码 `8888`（可在后台「修改密码」，存 `axh_admin_pwd_hash`），写入同一 localStorage 键，前后台同源同口径。

## 统计口径（前后台一致）

| 指标 | 口径 |
| --- | --- |
| 累计募集善款 | 各批次各规格桶数 × 单价求和 |
| 待入账善款 | Σ(结余桶 × 单价)，结余桶 = 累计回收 − 批次已入账 |
| 累计已帮扶支出 | 状态为“已拨付”的帮扶对象金额合计 |
| 待帮扶结余 | 累计募集 − 已帮扶 |
| 参与人数 / 人次 | 企业、个体、单位同名合并；个人按记录独立计次 |

单价表（`PRICE_TABLE`）：6.8L 0.108 元/桶、15L 0.198 元/桶、16.8L 0.216 元/桶。

## 部署到 Vercel（自动部署）

1. 打开 https://vercel.com/new ，用 GitHub 账号登录。
2. Import Git Repository → 选择 `jingbaiquan-recycle-h5`。
3. Framework Preset 选 **Other**，Build Command 留空，Output Directory 留空，直接 Deploy。
4. 约 30 秒后拿到 `https://xxx.vercel.app` 域名；以后每次 `git push` 到 `main` 自动重新部署。
5. 后台地址 = 域名 + `/admin.html`。

## 数据说明（重要）

当前为 **localStorage 单浏览器** 版本：后台录入的数据只存在录入者自己的浏览器里，其他人打开公示页看到的是演示种子数据。

正式对外公示前，需将 `app.js` 中的 `axios` / `hydrateFromAdmin` 与 `admin.html` 中的 `readState()/writeState()` 改为后端接口（Supabase 或自建 Node+MySQL），即可实现多人共享数据。接入点已在两个文件中预留标记。

## 备注

- 页面依赖外部字体与桶图 CDN，国内访问建议自行下载到本地 `assets/` 目录后改引用。
- 海外免费部署（Vercel / Supabase）域名无法国内 ICP 备案，微信内打开可能出现风险提示，正式对外推广建议使用已备案域名。

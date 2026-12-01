# Supabase 数据层

让「爱心回收」从 localStorage 演示版升级为多人共享的线上数据库。三步启用：建表 → 填 key → 换数据源。

## 目录

```
supabase/
├── schema.sql          # 建表 + 汇总函数 + RLS（在 SQL Editor 整段执行）
├── client.js           # 纯 fetch 接口层，暴露 window.AXH_SB
├── config.example.js   # 连接配置模板，复制成 config.js 后填值
└── README.md
```

## 1. 建库

1. 打开 https://supabase.com/dashboard ，新建项目（区域建议 Southeast Asia / Singapore，国内延迟最低）。
2. 进 **SQL Editor**，把 `schema.sql` 全文粘贴执行，看到 Success 即完成。
3. 表结构：`recycle_record`（回收登记）、`donate_batch`（捐赠批次）、`help_target`（帮扶对象）、`sys_config`（计提比例与台账存量）、`operate_log`（操作日志）、`admin_user`（后台账号）。

## 2. 填配置

1. **Project Settings → API** 复制 Project URL 和 `anon public` key。
2. 把 `config.example.js` 复制为 `config.js`，填入这两项（`config.js` 不进仓库）。
3. **Authentication → Users → Add user**，建一个后台管理员邮箱 + 密码（用于写权限）。

## 3. 页面接入

**公示页**（`index.html`）：在 `app.js` 之前引入两个脚本，并把 `hydrateFromAdmin()` 换成接口读取。

```html
<script src="./supabase/config.js"></script>
<script src="./supabase/client.js"></script>
<script src="./app.js"></script>
```

```js
/* app.js 中，替换原来的 hydrateFromAdmin 立即执行函数 */
async function hydrateFromApi(){
  if (!window.AXH_SB || !AXH_SB.isConfigured()) return; // 未配置则继续用演示数据
  try{
    const st = await AXH_SB.getState();
    if (st.board.length)   state.board   = st.board;
    if (st.cases.length)   state.cases   = st.cases;
    if (st.batches.length) state.batches = st.batches;
    if (st.ledger)         state.ledger  = Object.assign(state.ledger, st.ledger);
  }catch(e){ console.warn(e); }
}
```

初始化改为异步，保证先取数据再渲染：

```js
(async () => { await hydrateFromApi(); initFeeds(); renderAll(); })();
```

**后台页**（`admin.html`）：登录改为 Supabase Auth，读写走接口。

```js
async function doLogin(){
  const email = $("login-email").value.trim();   // 需在页面上新增一个邮箱输入框
  const pwd   = $("login-pwd").value.trim();
  try{
    await AXH_SB.signIn(email, pwd);
    $("login-mask").style.display = "none";
    await loadFromApi();
    renderAll();
  }catch(e){ $("login-err").textContent = e.message; }
}
```

```js
/* 替换 readState / writeState */
async function loadFromApi(){
  const st = await AXH_SB.getState();
  state = { ledger: st.ledger, logs: [], board: st.board, cases: st.cases, batches: st.batches };
}
```

增删改按条替换即可（函数签名与现有调用一一对应）：

| 现有写法 | 接口版 |
| --- | --- |
| `state.board.push(rec)` | `await AXH_SB.addRecord(rec)` |
| `state.board[i]=rec` | `await AXH_SB.updateRecord(state.board[i].id, rec)` |
| `state.board.splice(i,1)` | `await AXH_SB.delRecord(state.board[i].id)` |
| `state.batches.push(b)` | `await AXH_SB.addBatch(b)` |
| `state.cases.push(c)` | `await AXH_SB.addCase(c)` |
| `save()` 后记日志 | `await AXH_SB.log(action, detail)` |
| 计提比例 | `await AXH_SB.setConfig('rate_raise', 3)` |

## 权限模型（已写进 schema.sql）

- **匿名（anon）**：只能读 `recycle_record / donate_batch / help_target / sys_config / operate_log`，不能写任何表。
- **登录后台（authenticated）**：可增删改上述表。
- 所以后台必须先用 Supabase Auth 登录，再执行写操作；公示页全程匿名只读，安全。

## 额度（免费版）

| 项目 | 免费额度 |
| --- | --- |
| 数据库 | 500 MB |
| 月出流量 | 5 GB |
| 月活用户 | 50,000 MAU |
| 闲置休眠 | 连续 7 天无请求会暂停，下一次访问自动唤醒（首次访问略慢） |

## 注意

- 价格口径写死在 `price_of()`，改单价需同时改前端 `PRICE_TABLE` 和该函数，否则前后台数字不一致。
- 汇总口径以 `get_recycle_summary()` 为准，与前端 `getSummary()` 一致，可两边对账。
- Supabase 免费版域名无法国内 ICP 备案，微信内打开可能有风险提示。

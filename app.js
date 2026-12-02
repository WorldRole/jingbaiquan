/* 爱心回收 · 公益公示平台 · 页面逻辑
 * 数据全部来自 Supabase（与后台 admin.html 同一套表和口径）
 * 金额一律优先使用单据快照价 snap_price，缺失才回落到当前价目
 */
const $ = id => document.getElementById(id);
const fmt = n => Number(n || 0).toLocaleString("zh-CN");
const pad2 = n => String(n).padStart(2, "0");
function maskPhone(p){ const s = String(p || ""); return s.length >= 7 ? s.slice(0, 3) + "****" + s.slice(-4) : s; }
function todayStr(){ const d = new Date(); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function shiftDate(s, n){
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + n);
  return dt.getFullYear() + "-" + pad2(dt.getMonth() + 1) + "-" + pad2(dt.getDate());
}

const CFG = window.AXH_SB_CONFIG || {};
const API_ON = !!(window.AXH_SB && AXH_SB.isConfigured());
const REST_BASE = String(CFG.url || "").replace(/\/+$/, "") + "/rest/v1";

/* ============ 价目表（来自 bucket_price，后台可维护） ============ */
let PRICE_TABLE = {};   // 规格 -> { price, active }
let SPECS = [];         // 对外展示的规格
const DEFAULT_PRICES = { "6.8L": 0.11, "15L": 0.20, "16.8L": 0.22 };
const WEIGHTS = { "6.8L": "0.12 斤", "15L": "0.22 斤", "16.8L": "0.24 斤" };

Object.keys(DEFAULT_PRICES).forEach(k => { PRICE_TABLE[k] = { price: DEFAULT_PRICES[k], active: true }; });
SPECS = Object.keys(DEFAULT_PRICES);

function priceOf(sp){
  const t = PRICE_TABLE[sp];
  return (t && Number(t.price) > 0) ? Number(t.price) : 0;
}
/* 单据实际单价：优先快照价 */
function recPrice(r){
  const v = Number(r && r.snap_price);
  if (r && r.snap_price != null && !isNaN(v) && v > 0) return v;
  return priceOf(r && r.spec);
}
function isVolumeSpec(name){ return /^\d+(\.\d+)?\s*L$/i.test(String(name || "").trim()); }
function normPriceRow(r){
  const name = String(r.name || r.spec_name || "").trim();
  let price = r.price;
  if (price == null || Number(price) <= 0) price = r.unit_price;
  const active = (r.status !== false) && (r.is_active !== false);
  return { name: name, price: Number(price || 0), active: active };
}

/* ============ 轻量 REST（anon key 只读） ============ */
async function sb(path, opts){
  opts = opts || {};
  const res = await fetch(REST_BASE + path, {
    method: opts.method || "GET",
    headers: {
      apikey: CFG.anonKey || "",
      Authorization: "Bearer " + (CFG.anonKey || ""),
      "Content-Type": "application/json",
      Prefer: "return=representation"
    }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.message || data.hint || data.details)) || ("HTTP " + res.status);
    throw new Error(msg);
  }
  return data;
}

/* ============ 页面状态（全部由数据库填充，无假数据） ============ */
const state = {
  ledger: { recvMoney: 0, redeemed: 0, bucketsBySpec: { "6.8L": 0, "15L": 0, "16.8L": 0 }, rateRaise: 3, rateMgmt: 10 },
  board: [],
  feeds: [],
  cases: [],
  batches: []
};
let LAST_ERR = "";

async function loadPrices(){
  const rows = (await sb("/bucket_price?select=*&order=created_at.asc")) || [];
  const list = rows.map(normPriceRow).filter(x => x.name && x.price > 0);
  const used = new Set(state.board.map(r => r.spec).filter(Boolean));
  state.batches.forEach(b => Object.keys(b.items || {}).forEach(k => used.add(k)));

  PRICE_TABLE = {};
  list.forEach(p => {
    if (p.active || used.has(p.name)) PRICE_TABLE[p.name] = { price: p.price, active: p.active };
  });

  /* 对外价目只展示「容积规格」（6.8L / 15L / 16.8L 这类）+ 台账里实际用到的规格，
     避免桶厂按重量计价的旧条目（25kg塑料桶 / 吨桶 / 小蓝桶）出现在公益公示页 */
  SPECS = Object.keys(PRICE_TABLE).filter(name => {
    const p = PRICE_TABLE[name];
    return p.active && (isVolumeSpec(name) || used.has(name));
  });
  if (!SPECS.length) SPECS = Object.keys(PRICE_TABLE).filter(name => PRICE_TABLE[name].active);
  if (!SPECS.length) {
    Object.keys(DEFAULT_PRICES).forEach(k => { PRICE_TABLE[k] = { price: DEFAULT_PRICES[k], active: true }; });
    SPECS = Object.keys(DEFAULT_PRICES);
  }
}

async function loadLive(){
  const [rec, bat, cas, conf] = await Promise.all([
    sb("/recycle_record?select=*&order=record_date.desc,created_at.desc"),
    sb("/donate_batch?select=*&order=batch_date.desc"),
    sb("/help_target?select=*&order=code.desc"),
    sb("/sys_config?select=key,value")
  ]);

  state.board = (rec || []).map(x => ({
    id: x.id, kind: x.kind, name: x.name, masked: !!x.masked, phone: x.phone,
    spec: x.spec_name || x.spec, buckets: Number(x.buckets || 0),
    date: x.record_date, time: x.record_time || "", snap_price: x.snap_price
  }));

  state.cases = (cas || []).map(x => ({
    id: x.id, code: x.code, region: x.region, status: x.status,
    desc: x.description || "", money: Number(x.amount || 0),
    source: x.source || "", date: x.public_date || "待公示"
  }));

  state.batches = (bat || []).map(x => ({
    id: x.id, time: x.batch_date, items: x.items || {}, org: x.org || "", note: x.note || ""
  }));

  const cfg = {};
  (conf || []).forEach(row => { cfg[row.key] = row.value; });
  state.ledger = {
    bucketsBySpec: cfg.buckets_by_spec || { "6.8L": 0, "15L": 0, "16.8L": 0 },
    recvMoney: 0,
    redeemed: 0,
    rateRaise: cfg.rate_raise == null ? 3 : Number(cfg.rate_raise),
    rateMgmt: cfg.rate_mgmt == null ? 10 : Number(cfg.rate_mgmt)
  };

  await loadPrices();

  /* 最新动态：按日期+时间倒序取前 10 条真实记录 */
  const sorted = [...state.board].sort((a, b) => ((b.date || "") + (b.time || "") > (a.date || "") + (a.time || "")) ? 1 : -1);
  state.feeds = sorted.slice(0, 10);
}

/* ============ 汇总口径 ============ */
function allSpecs(){
  const set = new Set(SPECS);
  state.board.forEach(r => { if (r.spec) set.add(r.spec); });
  state.batches.forEach(b => Object.keys(b.items || {}).forEach(k => { if (k) set.add(k); }));
  return [...set];
}
function batchBuckets(b){ return Object.values(b.items || {}).reduce((a, c) => a + Number(c || 0), 0); }
function batchMoney(b){ return Object.entries(b.items || {}).reduce((s, [sp, n]) => s + Number(n || 0) * priceOf(sp), 0); }
function batchSpecText(b){ return Object.entries(b.items || {}).map(([sp, n]) => `${sp}×${fmt(n)}`).join(" · "); }

function getSummary(){
  const specs = allSpecs();
  const specTot = {}, batchSpecTot = {}, recvSpec = {}, leftSpec = {};
  specs.forEach(s => { specTot[s] = 0; batchSpecTot[s] = 0; recvSpec[s] = 0; leftSpec[s] = 0; });

  state.board.forEach(r => { if (specTot[r.spec] != null) specTot[r.spec] += Number(r.buckets || 0); });
  state.batches.forEach(b => Object.entries(b.items || {}).forEach(([sp, n]) => {
    if (batchSpecTot[sp] != null) batchSpecTot[sp] += Number(n || 0);
  }));

  const ledger = state.ledger.bucketsBySpec || {};
  specs.forEach(sp => {
    recvSpec[sp] = Number(ledger[sp] || 0) + specTot[sp];
    leftSpec[sp] = Math.max(recvSpec[sp] - batchSpecTot[sp], 0);
  });

  const redeemed = state.batches.reduce((s, b) => s + batchMoney(b), 0);
  const unredeemed = specs.reduce((s, sp) => s + leftSpec[sp] * priceOf(sp), 0);
  const totalBuckets = Object.values(specTot).reduce((a, c) => a + c, 0);
  const recvBuckets = Object.values(recvSpec).reduce((a, c) => a + c, 0);
  const leftBuckets = Object.values(leftSpec).reduce((a, c) => a + c, 0);
  const donated = state.cases.filter(c => c.status === "done").reduce((s, c) => s + Number(c.money || 0), 0);
  const undonated = Math.max(redeemed - donated, 0);

  const ledgerTotal = specs.reduce((s, sp) => s + Number(ledger[sp] || 0), 0);
  const recordTotal = specs.reduce((s, sp) => s + specTot[sp], 0);

  return { specs, specTot, batchSpecTot, recvSpec, leftSpec,
    redeemed, unredeemed, totalBuckets, recvBuckets, leftBuckets, donated, undonated,
    ledgerTotal, recordTotal };
}

/* ============ 首页 ============ */
function renderStats(){
  const s = getSummary();
  const TODAY = todayStr();
  const todayBuckets = state.board.filter(r => r.date === TODAY).reduce((a, c) => a + Number(c.buckets || 0), 0);
  const done = state.cases.filter(c => c.status === "done").length;
  const wait = state.cases.length - done;
  const disposed = Object.values(s.batchSpecTot).reduce((a, c) => a + c, 0);

  $("stat-buckets").innerHTML = fmt(todayBuckets) + "<small>桶</small>";
  $("stat-money").textContent = "¥" + s.redeemed.toFixed(2);
  $("stat-families").innerHTML = fmt(state.cases.length) + "<small>批</small>";
  $("fam-split").innerHTML = `<span class="on">已拨付 ${done}</span> · <span class="wait">待拨付 ${wait}</span>`;
  $("stat-today").innerHTML = fmt(s.recvBuckets) + "<small>桶</small>";
  $("today-split").innerHTML = `<span class="blue">已出 ${fmt(disposed)}</span> · <span class="wait">结余 ${fmt(s.leftBuckets)}</span> · 期初 ${fmt(s.ledgerTotal)} + 台账 ${fmt(s.recordTotal)}`;
}

/* 价目表容器：优先用带 id 的容器；否则就地改造首页静态价目块（保留表头、清掉写死的行） */
function priceTableHost(){
  let el = $("price-table-body");
  if (el) return el;
  const box = document.querySelector("#view-home .price-table");
  if (!box) return null;
  box.innerHTML = '<div class="pt-row head"><div>桶规格</div><div>单桶重量</div><div>单个回收价</div><div>100桶总价</div></div>';
  el = document.createElement("div");
  el.id = "price-table-body";
  box.appendChild(el);
  return el;
}
function renderPriceTable(){
  const el = priceTableHost();
  if (!el) return;
  if (!SPECS.length) {
    el.innerHTML = `<div class="pt-row"><div style="flex:4;color:var(--ink-3)">暂无价目</div></div>`;
    return;
  }
  el.innerHTML = SPECS.map(sp => {
    const p = priceOf(sp);
    return `<div class="pt-row"><div class="spec-name">${sp}</div><div>${WEIGHTS[sp] || "—"}</div>` +
      `<div class="price">${p.toFixed(3)} 元</div><div>${(p * 100).toFixed(2)} 元</div></div>`;
  }).join("");
}

const KIND_MAP = { person: { label: "个人", cls: "person" }, enterprise: { label: "企业", cls: "enterprise" }, individual: { label: "个体", cls: "individual" }, institution: { label: "单位", cls: "institution" } };
function badges(r){
  const k = KIND_MAP[r.kind] || KIND_MAP.person;
  let b = `<span class="badge ${k.cls}">${k.label}</span>`;
  if (r.masked) b += '<span class="badge mask">名称加密</span>';
  return b;
}
function subLine(r){ return maskPhone(r.phone); }
function specBadge(r){ return r.spec ? `<span class="badge spec">${r.spec}</span>` : ""; }
function recordMoney(r){ return Number(r.buckets || 0) * recPrice(r); }
function moneyText(r){ return recordMoney(r).toFixed(2); }

function renderFeeds(){
  const el = $("feed-list");
  if (!el) return;
  if (!state.feeds.length) {
    el.innerHTML = `<div class="feed-item"><div class="body"><div class="line1" style="color:var(--ink-3)">暂无回收动态</div></div></div>`;
    return;
  }
  el.innerHTML = state.feeds.map(f => `
  <div class="feed-item">
    <div class="avatar ${KIND_MAP[f.kind] ? f.kind : "person"}">${f.kind === "enterprise" ? "企" : f.kind === "individual" ? "户" : f.kind === "institution" ? "公" : String(f.name || "").slice(0, 1)}</div>
    <div class="body">
      <div class="line1"><b>${f.name}</b>${badges(f)}${specBadge(f)} 爱心回收 <b>${fmt(f.buckets)}</b> 桶</div>
      <div class="line2">${subLine(f)} · ${f.time || f.date || ""} · 约捐 ¥${moneyText(f)}</div>
    </div>
  </div>`).join("");
}

/* ============ 爱心榜 ============ */
let boardFilter = "all", boardKw = "", dateMode = "all", customStart = "", customEnd = "";
function matchDate(r){
  const TODAY = todayStr();
  if (dateMode === "today") return r.date === TODAY;
  if (dateMode === "week") return r.date >= shiftDate(TODAY, -6);
  if (dateMode === "month") return r.date >= shiftDate(TODAY, -29);
  if (dateMode === "custom") {
    if (customStart && r.date < customStart) return false;
    if (customEnd && r.date > customEnd) return false;
    return true;
  }
  return true;
}
const MERGE_KINDS = ["enterprise", "individual", "institution"];
function mergeRecords(records){
  const map = new Map();
  let pid = 0;
  records.forEach(r => {
    const mergeable = MERGE_KINDS.includes(r.kind);
    const key = mergeable ? r.kind + "|" + r.name : "p|" + (pid++);
    if (!map.has(key)) {
      map.set(key, { ...r, buckets: 0, items: {}, money: 0, count: 0, _key: key, _rows: [] });
    }
    const g = map.get(key);
    g._rows.push(r);
    g.buckets += Number(r.buckets || 0);
    g.money += recordMoney(r);
    g.count += 1;
    if (((r.date || "") + (r.time || "")) > ((g.date || "") + (g.time || ""))) {
      g.kind = r.kind; g.name = r.name; g.masked = r.masked; g.phone = r.phone; g.date = r.date; g.time = r.time;
    }
  });
  return [...map.values()];
}
function renderBoardSummary(){
  $("board-recycle").innerHTML = fmt(state.board.length) + "<small>次</small>";
  $("board-donate").innerHTML = fmt(mergeRecords(state.board).length) + "<small>人</small>";
}
let rankRowsByKey = {};
function renderBoard(){
  let list = [...state.board];
  if (boardFilter !== "all") list = list.filter(x => x.kind === boardFilter);
  const kw = boardKw.trim().toLowerCase();
  if (kw) list = list.filter(x => String(x.name || "").toLowerCase().includes(kw));
  list = list.filter(matchDate);
  list = mergeRecords(list);
  list.sort((a, b) => b.buckets - a.buckets);
  rankRowsByKey = {};
  list.forEach(r => { rankRowsByKey[r._key] = r._rows; });

  const el = $("rank-list");
  if (!list.length) {
    el.innerHTML = `<div class="empty"><div class="ei">🔍</div>未查询到符合条件的爱心记录</div>`;
    return;
  }
  el.innerHTML = list.map((r, i) => {
    const cls = i === 0 ? "top1" : i === 1 ? "top2" : i === 2 ? "top3" : "";
    return `
  <div class="rank-item ${cls}" onclick="openRank('${r._key}')">
    <div class="rank-no">${i + 1}</div>
    <div class="info">
      <div class="name">${r.name}${badges(r)}</div>
      <div class="phone">${subLine(r)} · ${r.date || ""} · 累计约捐 ¥${r.money.toFixed(2)}</div>
    </div>
    <div class="count"><div class="n">${fmt(r.buckets)}</div><div class="u">桶</div></div>
  </div>`;
  }).join("");
}

function openRank(key){
  const rows = rankRowsByKey[key];
  if (!rows || !rows.length) return;
  rows.sort((a, b) => ((b.date || "") + (b.time || "") > (a.date || "") + (a.time || "")) ? 1 : -1);
  const r0 = rows[0];
  const agg = {}; allSpecs().forEach(s => agg[s] = 0);
  rows.forEach(x => { if (agg[x.spec] != null) agg[x.spec] += Number(x.buckets || 0); });
  const total = rows.reduce((a, c) => a + Number(c.buckets || 0), 0);
  const money = rows.reduce((a, c) => a + recordMoney(c), 0);
  const specRows = Object.entries(agg).filter(([, n]) => n > 0).map(([sp, n]) =>
    `<p>${sp} 空桶：<b>${fmt(n)}</b> 桶　·　约 ¥${(n * priceOf(sp)).toFixed(2)}</p>`).join("");

  $("sheet-title").innerHTML = `${r0.name} ${badges(r0)}`;
  $("sheet-body").innerHTML = `
  <p>登记记录：${rows.length} 条　｜　${subLine(r0)}</p>
  ${specRows}
  <p>合计空桶：<b style="color:var(--red)">${fmt(total)}</b> 桶　｜　累计约捐 <b style="color:var(--red)">¥${money.toFixed(2)}</b></p>`;
  $("mask").classList.add("show");
}

/* ============ 捐赠公示 ============ */
function renderCases(){
  const el = $("case-list");
  if (!el) return;
  if (!state.cases.length) {
    el.innerHTML = `<div class="empty"><div class="ei">🤝</div>暂无帮扶公示</div>`;
    return;
  }
  el.innerHTML = state.cases.map((c, i) => `
  <div class="case-card" onclick="openSheet(${i})">
    <div class="head">
      <div class="region">${c.region}</div>
      <div class="status ${c.status === "done" ? "done" : "wait"}">${c.status === "done" ? "已拨付" : "待拨付"}</div>
    </div>
    <div class="desc">${c.desc}</div>
    <div class="meta">
      <div class="m">帮扶金额<b class="money">¥${fmt(c.money)}</b></div>
      <div class="m">资金来源<b>${c.source}</b></div>
      <div class="m">公示日期<b>${c.date}</b></div>
    </div>
  </div>`).join("");
}
function openSheet(i){
  const c = state.cases[i];
  if (!c) return;
  $("sheet-title").textContent = c.region;
  $("sheet-body").innerHTML = `
  <p>编号：${c.code || c.id}</p>
  <p>${c.desc}</p>
  <p>帮扶金额：<b style="color:var(--red)">¥${fmt(c.money)}</b>　｜　资金来源：${c.source}</p>
  <p>状态：${c.status === "done" ? "已由公益组织拨付到位" : "待本批次汇总后统一拨付"}</p>`;
  $("mask").classList.add("show");
}
function closeSheet(){ $("mask").classList.remove("show"); }

function renderGivingSummary(){
  const s = getSummary();
  $("spec-grid").innerHTML = s.specs.map(sp => `
  <div class="spec-card">
    <div class="sn">${sp}<span class="tag">累计桶数</span></div>
    <div class="sv">${fmt(s.specTot[sp])}<span class="unit">桶</span></div>
  </div>`).join("");
  $("metric-grid").innerHTML = `
  <div class="metric m-green"><div class="ml">累计募集善款</div><div class="mv">¥${s.redeemed.toFixed(2)}</div></div>
  <div class="metric m-orange"><div class="ml">待入账善款<span class="live">实时</span></div><div class="mv" id="unr-mv">¥${s.unredeemed.toFixed(2)}</div></div>
  <div class="metric m-red"><div class="ml">累计已帮扶支出</div><div class="mv">¥${s.donated.toFixed(2)}</div></div>
  <div class="metric m-gray"><div class="ml">待帮扶结余</div><div class="mv">¥${s.undonated.toFixed(2)}</div></div>`;

  const disposed = Object.values(s.batchSpecTot).reduce((a, c) => a + c, 0);
  const nt = document.querySelector("#view-giving p.notice");
  if (nt) {
    nt.textContent = "累计回收空桶 " + fmt(s.recvBuckets) + " 桶 = 期初存量 " + fmt(s.ledgerTotal) +
      " 桶 + 台账登记 " + fmt(s.recordTotal) + " 桶；已入批次 " + fmt(disposed) +
      " 桶，结余 " + fmt(s.leftBuckets) + " 桶。与后台「累计回收空桶」同一口径。";
  }
}

function renderBatches(){
  const el = $("batch-list");
  if (!el) return;
  const list = state.batches;
  if (!list.length) {
    el.innerHTML = `<div class="tl-item"><div class="c" style="color:var(--ink-3)">暂无捐赠批次</div></div>`;
    return;
  }
  const totalMoney = list.reduce((s, b) => s + batchMoney(b), 0);
  const totalBk = list.reduce((s, b) => s + batchBuckets(b), 0);
  const s = getSummary();
  el.innerHTML = list.map(b => `
  <div class="tl-item">
    <div class="t">${b.time}</div>
    <div class="c">回收空桶 <b>${fmt(batchBuckets(b))}</b> 桶 · 兑换善款 <b>¥${batchMoney(b).toFixed(2)}</b></div>
    <div class="spec-line">规格明细：${batchSpecText(b)}</div>
    <div class="org">转交 ${b.org} ｜ ${b.note}</div>
  </div>`).join("") + `
  <div class="tl-item" style="border-color:var(--red)">
    <div class="t">合计 · ${list.length} 批次</div>
    <div class="c">回收空桶 <b>${fmt(totalBk)}</b> 桶 · 兑换善款 <b style="color:var(--red)">¥${totalMoney.toFixed(2)}</b></div>
    <div class="org">按各规格桶数 × 规格单价实际核算，即「累计募集善款」实时口径</div>
    <div class="org">结余未入账桶数：${s.specs.map(sp => `${sp}×${fmt(s.leftSpec[sp])}`).join(" · ")}（对应「待入账善款」）</div>
  </div>`;
}

/* ============ 项目说明页 ============ */
function renderCost(){
  const s = getSummary();
  const raiseRate = (state.ledger.rateRaise != null ? state.ledger.rateRaise : 3) / 100;
  const mgmtRate = (state.ledger.rateMgmt != null ? state.ledger.rateMgmt : 10) / 100;
  const raise = (s.redeemed + s.unredeemed) * raiseRate;
  const mgmt = s.redeemed * mgmtRate;
  const total = raise + mgmt;
  const execRate = s.redeemed > 0 ? s.donated / s.redeemed * 100 : 0;
  const costRate = s.redeemed > 0 ? raise / s.redeemed * 100 : 0;
  const pct = n => Math.min(n, 100).toFixed(1) + "%";
  $("cost-card").innerHTML = `
  <div class="cost-row">
    <div class="cl"><div class="ct">募捐成本（运输/仓储/人工）</div><div class="cd">回收运输、仓储、分拣人工等必要费用，按募集与待入账总额的 ${(raiseRate * 100).toFixed(1)}% 计提</div></div>
    <div class="cv">¥${raise.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-row">
    <div class="cl"><div class="ct">管理费用</div><div class="cd">按累计募集善款的 ${(mgmtRate * 100).toFixed(1)}% 计提，依章程及监管比例列支</div></div>
    <div class="cv">¥${mgmt.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-row total">
    <div class="cl"><div class="ct">成本合计</div><div class="cd">募捐成本 + 管理费用</div></div>
    <div class="cv">¥${total.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-rate">
    <div class="rt"><div class="rl">善款帮扶执行率（已帮扶 ÷ 累计募集）</div><div class="rv">${pct(execRate)}</div></div>
    <div class="bar"><i style="width:${Math.min(execRate, 100)}%"></i></div>
    <div class="rd">反映已募集善款的动用进度，结余将继续用于后续帮扶。</div>
  </div>
  <div class="cost-rate">
    <div class="rt"><div class="rl">募捐成本占募集比例</div><div class="rv">${pct(costRate)}</div></div>
    <div class="bar"><i style="width:${Math.min(costRate, 100)}%"></i></div>
    <div class="rd">运输、仓储、分拣等必要费用，按监管比例据实列支。</div>
  </div>`;

  let priceEl = $("about-prices");
  if (!priceEl) {
    const li = [...document.querySelectorAll("#view-about ul li")]
      .find(x => String(x.textContent).includes("回收单价按桶规格执行"));
    if (li) { li.id = "about-prices"; priceEl = li; }
  }
  if (priceEl && SPECS.length) {
    priceEl.textContent = "回收单价按空桶规格执行：" +
      SPECS.map(sp => `${sp} ${priceOf(sp).toFixed(3)} 元/桶`).join("、") +
      "，实时价目以首页「空桶回收价目」为准。";
  }
}

/* ============ 统一的渲染入口 ============ */
function renderAllPage(){
  renderStats(); renderPriceTable(); renderFeeds();
  renderBoard(); renderBoardSummary();
  renderCases(); renderBatches(); renderGivingSummary(); renderCost();
}
function showSyncHint(msg){
  const badge = document.querySelector(".topbar .live");
  if (badge) badge.innerHTML = msg;
}

async function pull(first){
  if (!API_ON) { renderAllPage(); return; }
  try {
    await loadLive();
    LAST_ERR = "";
    renderAllPage();
    showSyncHint('<span class="dot"></span>' + (first ? "实时同步中" : "实时同步中"));
  } catch (e) {
    LAST_ERR = e && e.message || String(e);
    console.warn("[AXH] 数据同步失败", e);
    if (first) renderAllPage();
    showSyncHint('<span class="dot" style="background:#ffd166"></span>同步失败，稍后重试');
  }
}

/* ============ 交互绑定 ============ */
(function bindUI(){
  if ($("mask")) $("mask").addEventListener("click", e => { if (e.target === $("mask")) closeSheet(); });

  document.querySelectorAll(".tab").forEach(t => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(x => x.classList.remove("on"));
      document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
      t.classList.add("on");
      const v = $("view-" + t.dataset.view);
      if (v) v.classList.add("active");
    });
  });

  document.querySelectorAll(".board-filter .chip").forEach(ch => {
    ch.addEventListener("click", () => {
      document.querySelectorAll(".board-filter .chip").forEach(x => x.classList.remove("on"));
      ch.classList.add("on"); boardFilter = ch.dataset.filter; renderBoard();
    });
  });

  if ($("kw-input")) $("kw-input").addEventListener("input", e => { boardKw = e.target.value; renderBoard(); });

  document.querySelectorAll("#date-filter .chip").forEach(ch => {
    ch.addEventListener("click", () => {
      document.querySelectorAll("#date-filter .chip").forEach(x => x.classList.remove("on"));
      ch.classList.add("on"); dateMode = ch.dataset.date;
      $("custom-date").classList.toggle("show", dateMode === "custom");
      renderBoard();
    });
  });

  const st = $("date-start"), en = $("date-end");
  if (st) { st.max = todayStr(); st.addEventListener("change", e => { customStart = e.target.value; renderBoard(); }); }
  if (en) { en.max = todayStr(); en.addEventListener("change", e => { customEnd = e.target.value; renderBoard(); }); }

  document.querySelectorAll(".faq-q").forEach(q => {
    q.addEventListener("click", () => q.parentElement.classList.toggle("open"));
  });
})();

/* ============ 启动 ============ */
pull(true);
if (API_ON) {
  setInterval(() => pull(false), 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(false); });
}

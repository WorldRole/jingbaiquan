/* 爱心回收 · 公益公示平台 · 页面逻辑 */
const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString("zh-CN");
function maskPhone(p){ return p.slice(0,3)+"****"+p.slice(7); }
const surnames = ["张","李","王","刘","陈","杨","赵","黄","周","吴","徐","孙","马","朱","胡","郭","何","林"];
const sexes = ["先生","女士"];
const entPlain = ["福聚成餐饮有限公司","云溪茶楼","鼎盛棋牌室","恒信商贸有限公司","悦享养生馆","清源服务部"];
const entMasked = ["京***茶社","**商贸有限公司","**棋牌室","云***餐饮","**养生馆"];
const indPlain = ["老王粮油店","姐妹小吃铺","张记便利店","李姐果蔬店"];
const indMasked = ["**便利店","李***小吃铺","**果蔬店","王***粮油店"];
const instPlain = ["区图书馆","密云区实验中学","社区卫生服务站","老年活动中心"];
const instMasked = ["**服务中心","区***站","**活动中心"];
const PRICE_TABLE = {"6.8L":{weight:0.12, price:0.108},"15L":{weight:0.22, price:0.198},"16.8L":{weight:0.24, price:0.216}};
const SPECS = Object.keys(PRICE_TABLE);
const TODAY = "2026-11-27";
function shiftDate(s, n){
const [y,m,d] = s.split("-").map(Number);
const dt = new Date(y, m-1, d); dt.setDate(dt.getDate()+n);
const p = x => String(x).padStart(2,"0");
return `${dt.getFullYear()}-${p(dt.getMonth()+1)}-${p(dt.getDate())}`;
}
function randPhone(){
const pre = ["135","136","137","138","139","150","151","152","158","159","186","188","189","133"];
let s = pre[Math.floor(Math.random()*pre.length)];
for(let i=0;i<8;i++) s += Math.floor(Math.random()*10);
return s;
}
function nowTime(){
const d=new Date(),p=n=>String(n).padStart(2,"0");
return `${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const state = {
ledger:{ recvMoney:1000.00, redeemed:820.00, disposedBuckets:1086,
  bucketsBySpec:{"6.8L":1700, "15L":1100, "16.8L":1150},
  cost:{ raise:286.00, mgmt:120.00, third:0.00 } },
board:[
  {kind:"enterprise", name:"福聚成餐饮有限公司", masked:false, phone:"13811230001", spec:"16.8L", date:"2026-11-27", buckets:156, time:"11-27 09:30"},
  {kind:"institution", name:"区图书馆", masked:false, phone:"13811230010", spec:"15L", date:"2026-11-27", buckets:88, time:"11-27 09:05"},
  {kind:"person", name:"张先生", phone:"13811234567", spec:"15L", date:"2026-11-27", buckets:128, time:"11-27 09:12"},
  {kind:"enterprise", name:"京***茶社", masked:true, phone:"13922340002", spec:"15L", date:"2026-11-27", buckets:118, time:"11-27 08:40"},
  {kind:"individual", name:"老王粮油店", masked:false, phone:"13611230006", spec:"6.8L", date:"2026-11-27", buckets:97, time:"11-27 08:05"},
  {kind:"person", name:"李女士", phone:"13922345678", spec:"15L", date:"2026-11-27", buckets:106, time:"11-27 08:15"},
  {kind:"enterprise", name:"**商贸有限公司", masked:true, phone:"13733450003", spec:"16.8L", date:"2026-11-26", buckets:92, time:"11-26 17:22"},
  {kind:"individual", name:"**便利店", masked:true, phone:"13544560007", spec:"6.8L", date:"2026-11-26", buckets:85, time:"11-26 16:40"},
  {kind:"person", name:"王女士", phone:"13733456789", spec:"15L", date:"2026-11-26", buckets:88, time:"11-26 16:40"},
  {kind:"person", name:"刘先生", phone:"15044567890", spec:"6.8L", date:"2026-11-26", buckets:78, time:"11-26 15:05"},
  {kind:"enterprise", name:"鼎盛棋牌室", masked:false, phone:"15155670004", spec:"15L", date:"2026-11-26", buckets:71, time:"11-26 13:28"},
  {kind:"individual", name:"姐妹小吃铺", masked:false, phone:"15866780008", spec:"6.8L", date:"2026-11-26", buckets:63, time:"11-26 12:16"},
  {kind:"person", name:"陈女士", phone:"15155678901", spec:"15L", date:"2026-11-26", buckets:66, time:"11-26 11:38"},
  {kind:"enterprise", name:"**棋牌室", masked:true, phone:"15266780005", spec:"15L", date:"2026-11-25", buckets:54, time:"11-25 16:47"},
  {kind:"individual", name:"李***小吃铺", masked:true, phone:"15977890009", spec:"6.8L", date:"2026-11-25", buckets:45, time:"11-25 15:30"},
  {kind:"person", name:"赵女士", phone:"15877890123", spec:"6.8L", date:"2026-11-25", buckets:47, time:"11-25 14:20"},
  {kind:"person", name:"黄先生", phone:"15988901234", spec:"6.8L", date:"2026-11-25", buckets:39, time:"11-25 10:11"},
  {kind:"person", name:"李女士", phone:"13811239988", spec:"6.8L", date:"2026-11-27", buckets:52, time:"11-27 10:35"},
  {kind:"person", name:"李女士", phone:"13811239988", spec:"15L", date:"2026-11-27", buckets:38, time:"11-27 10:22"},
  {kind:"enterprise", name:"**商贸有限公司", masked:true, phone:"13811239977", spec:"16.8L", date:"2026-11-27", buckets:41, time:"11-27 10:08"},
  {kind:"individual", name:"老王粮油店", masked:false, phone:"13811239966", spec:"15L", date:"2026-11-27", buckets:27, time:"11-27 09:54"},
  {kind:"institution", name:"密云区实验中学", masked:false, phone:"13811239955", spec:"6.8L", date:"2026-11-27", buckets:33, time:"11-27 09:41"},
],
feeds:[],
cases:[
  {id:"A-2026-003", region:"北京密云 · 某高龄家庭", status:"wait", desc:"两位老人年事已高，无稳定收入，待本批次善款汇总后统一发放生活补助。", money:600, source:"第三批次爱心善款", date:"待公示"},
  {id:"A-2026-002", region:"河北 · 某残障家庭", status:"done", desc:"家中主要成员残障，子女在读，本次帮扶用于子女学习用品与基本生活补贴。", money:500, source:"第二批次爱心善款", date:"2026-11-20"},
  {id:"A-2026-001", region:"北京平谷 · 某单亲家庭", status:"done", desc:"单亲抚养两名子女，收入微薄，本次给予秋冬衣物与生活物资帮扶。", money:200, source:"第一批次爱心善款", date:"2026-11-08"},
],
batches:[
  {time:"2026-11-20", items:{"6.8L":500,"15L":400,"16.8L":300}, org:"区红十字会", note:"困难家庭生活补助与物资帮扶"},
  {time:"2026-11-08", items:{"6.8L":450,"15L":350,"16.8L":250}, org:"合作爱心公益组织", note:"单亲家庭及残障家庭生活补贴"},
  {time:"2026-10-26", items:{"6.8L":480,"15L":400,"16.8L":300}, org:"区红十字会", note:"秋冬慰问物资发放"},
  {time:"2026-10-12", items:{"6.8L":400,"15L":320,"16.8L":240}, org:"合作爱心公益组织", note:"困难家庭学业帮扶补贴"},
]
};
(function hydrateFromAdmin(){
try{
  const raw=localStorage.getItem("axh_admin_state_v1");
  if(!raw) return;
  const a=JSON.parse(raw);
  if(Array.isArray(a.board)&&a.board.length) state.board=a.board;
  if(Array.isArray(a.cases)&&a.cases.length) state.cases=a.cases;
  if(Array.isArray(a.batches)&&a.batches.length) state.batches=a.batches;
  if(a.ledger){
    if(a.ledger.bucketsBySpec) state.ledger.bucketsBySpec=a.ledger.bucketsBySpec;
    if(a.ledger.rateRaise!=null) state.ledger.rateRaise=a.ledger.rateRaise;
    if(a.ledger.rateMgmt!=null) state.ledger.rateMgmt=a.ledger.rateMgmt;
  }
}catch(e){}
})();
function getSummary(){
const specTot = {}; SPECS.forEach(s=>specTot[s]=0);
state.board.forEach(r=>{ if(specTot[r.spec]!=null) specTot[r.spec]+=r.buckets; });
const totalBuckets = Object.values(specTot).reduce((a,c)=>a+c,0);
const recvMoney = state.ledger.recvMoney;
const redeemed = state.batches.reduce((sum,b)=>sum+batchMoney(b),0);
const batchSpecTot = {}; SPECS.forEach(s=>batchSpecTot[s]=0);
state.batches.forEach(b=>Object.entries(b.items).forEach(([sp,n])=>{ if(batchSpecTot[sp]!=null) batchSpecTot[sp]+=n; }));
const recvSpec = {}; SPECS.forEach(s=>recvSpec[s]=(state.ledger.bucketsBySpec[s]||0)+specTot[s]);
const recvBuckets = Object.values(recvSpec).reduce((a,c)=>a+c,0);
const leftSpec = {}; SPECS.forEach(s=>leftSpec[s]=Math.max(recvSpec[s]-batchSpecTot[s],0));
const leftBuckets = Object.values(leftSpec).reduce((a,c)=>a+c,0);
const unredeemed = SPECS.reduce((sum,sp)=>sum+leftSpec[sp]*PRICE_TABLE[sp].price, 0);
const donated = state.cases.filter(c=>c.status==="done").reduce((sum,c)=>sum+c.money,0);
const undonated = Math.max(redeemed-donated, 0);
return {specTot, totalBuckets, recvMoney, redeemed, unredeemed, recvSpec, recvBuckets, leftSpec, leftBuckets, batchSpecTot, donated, undonated};
}
function renderStats(){
const s = getSummary();
const cases = state.cases;
const done = cases.filter(c=>c.status==="done").length;
const wait = cases.length - done;
const todayBuckets = state.board.filter(r=>r.date===TODAY).reduce((a,c)=>a+c.buckets,0);
const totalRecv = s.recvBuckets;
const disposed = SPECS.reduce((sum,sp)=>sum+(s.batchSpecTot[sp]||0),0);
const pending = s.leftBuckets;
$("stat-buckets").innerHTML = fmt(todayBuckets)+"<small>桶</small>";
$("stat-money").textContent = "¥"+s.redeemed.toFixed(2);
$("stat-families").innerHTML = fmt(cases.length)+"<small>批</small>";
$("fam-split").innerHTML = `<span class="on">已拨付 ${done}</span> · <span class="wait">待拨付 ${wait}</span>`;
$("stat-today").innerHTML = fmt(totalRecv)+"<small>桶</small>";
$("today-split").innerHTML = `<span class="blue">已出 ${fmt(disposed)}</span> · <span class="wait">结余 ${fmt(pending)}</span>`;
}
const KIND_MAP = {
person: {label:"个人", cls:"person"},
enterprise: {label:"企业", cls:"enterprise"},
individual: {label:"个体", cls:"individual"},
institution:{label:"单位", cls:"institution"}
};
function badges(r){
const k = KIND_MAP[r.kind]||KIND_MAP.person;
let b = `<span class="badge ${k.cls}">${k.label}</span>`;
if(r.masked) b += '<span class="badge mask">名称加密</span>';
return b;
}
function subLine(r){ return maskPhone(r.phone); }
function specBadge(r){ return r.spec?`<span class="badge spec">${r.spec}</span>`:""; }
function recordMoney(r){
const p = PRICE_TABLE[r.spec];
return p ? r.buckets*p.price : 0;
}
function moneyText(r){ return recordMoney(r).toFixed(2); }
function batchBuckets(b){ return Object.values(b.items).reduce((a,c)=>a+c,0); }
function batchMoney(b){ return Object.entries(b.items).reduce((sum,[spec,n])=>sum+n*PRICE_TABLE[spec].price,0); }
function batchSpecText(b){ return Object.entries(b.items).map(([spec,n])=>`${spec}×${n}`).join(" · "); }
function renderFeeds(){
const el = $("feed-list");
el.innerHTML = state.feeds.map(f=>`
  <div class="feed-item">
    <div class="avatar ${f.kind==='person'?'person':f.kind==='enterprise'?'enterprise':f.kind==='individual'?'individual':f.kind==='institution'?'institution':''}">${f.kind==='enterprise'?'企':f.kind==='individual'?'户':f.kind==='institution'?'公':f.name.slice(0,1)}</div>
    <div class="body">
      <div class="line1"><b>${f.name}</b>${badges(f)}${specBadge(f)} 爱心回收 <b>${f.buckets}</b> 桶</div>
      <div class="line2">${subLine(f)} · ${f.time} · 约捐 ¥${moneyText(f)}</div>
    </div>
  </div>`).join("");
}
function dateInRange(dateStr, mode, start, end){
if(!dateStr) return true;
if(mode==="today") return dateStr===TODAY;
if(mode==="week") return dateStr>=shiftDate(TODAY,-6);
if(mode==="month") return dateStr>=shiftDate(TODAY,-29);
if(mode==="custom"){
  if(start && dateStr<start) return false;
  if(end && dateStr>end) return false;
  return true;
}
return true;
}
let boardFilter = "all", boardKw = "", dateMode = "all", customStart = "", customEnd = "";
function matchDate(r){
if(dateMode==="today") return r.date===TODAY;
if(dateMode==="week") return r.date>=shiftDate(TODAY,-6);
if(dateMode==="month") return r.date>=shiftDate(TODAY,-29);
if(dateMode==="custom"){
  if(customStart && r.date<customStart) return false;
  if(customEnd && r.date>customEnd) return false;
  return true;
}
return true;
}
const MERGE_KINDS = ["enterprise","individual","institution"];
function mergeRecords(records){
const map = new Map();
let pid = 0;
records.forEach(r=>{
  const mergeable = MERGE_KINDS.includes(r.kind);
  const key = mergeable ? r.kind+"|"+r.name : "p|"+(pid++);
  if(!map.has(key)){
    map.set(key, { ...r, buckets:0, items:Object.fromEntries(SPECS.map(s=>[s,0])), money:0, count:0, _key:key, _rows:[] });
  }
  const g = map.get(key);
  g._rows.push(r);
  g.buckets += r.buckets;
  if(g.items[r.spec]!=null) g.items[r.spec]+=r.buckets;
  g.money += recordMoney(r);
  g.count += 1;
  if((r.date+" "+r.time) > (g.date+" "+g.time)){
    g.kind=r.kind; g.name=r.name; g.masked=r.masked; g.phone=r.phone; g.date=r.date; g.time=r.time;
  }
});
return [...map.values()];
}
function renderBoardSummary(){
const totalTimes = state.board.length;
const totalPeople = mergeRecords(state.board).length;
$("board-recycle").innerHTML = fmt(totalTimes)+"<small>次</small>";
$("board-donate").innerHTML = fmt(totalPeople)+"<small>人</small>";
}
function renderBoard(){
let list = [...state.board];
if(boardFilter!=="all") list = list.filter(x=>x.kind===boardFilter);
const kw = boardKw.trim().toLowerCase();
if(kw) list = list.filter(x=>x.name.toLowerCase().includes(kw));
list = list.filter(matchDate);
list = mergeRecords(list);
list.sort((a,b)=>b.buckets-a.buckets);
rankRowsByKey = {};
list.forEach(r=>{ rankRowsByKey[r._key]=r._rows; });
const el = $("rank-list");
if(!list.length){
  el.innerHTML = `<div class="empty"><div class="ei">🔍</div>未查询到符合条件的爱心记录</div>`;
  return;
}
el.innerHTML = list.map((r,i)=>{
  const cls = i===0?"top1":i===1?"top2":i===2?"top3":"";
  return `
  <div class="rank-item ${cls}" onclick="openRank('${r._key}')">
    <div class="rank-no">${i+1}</div>
    <div class="info">
      <div class="name">${r.name}${badges(r)}</div>
      <div class="phone">${subLine(r)} · ${r.date} · 累计约捐 ¥${r.money.toFixed(2)}</div>
    </div>
    <div class="count"><div class="n">${r.buckets}</div><div class="u">桶</div></div>
  </div>`;
}).join("");
}
function renderCases(){
$("case-list").innerHTML = state.cases.map((c,i)=>`
  <div class="case-card" onclick="openSheet(${i})">
    <div class="head">
      <div class="region">${c.region}</div>
      <div class="status ${c.status==='done'?'done':'wait'}">${c.status==='done'?'已拨付':'待拨付'}</div>
    </div>
    <div class="desc">${c.desc}</div>
    <div class="meta">
      <div class="m">帮扶金额<b class="money">¥${fmt(c.money)}</b></div>
      <div class="m">资金来源<b>${c.source}</b></div>
      <div class="m">公示日期<b>${c.date}</b></div>
    </div>
  </div>`).join("");
}
function gBoard(){ return state.board; }
function gBatches(){ return state.batches; }
let lastTick = nowTime();
function renderGivingSummary(){
const s = getSummary();
$("spec-grid").innerHTML = SPECS.map(sp=>`
  <div class="spec-card">
    <div class="sn">${sp}<span class="tag">累计桶数</span></div>
    <div class="sv">${fmt(s.specTot[sp])}<span class="unit">桶</span></div>
  </div>`).join("");
$("metric-grid").innerHTML = `
  <div class="metric m-green"><div class="ml">累计募集善款</div><div class="mv">¥${s.redeemed.toFixed(2)}</div></div>
  <div class="metric m-orange"><div class="ml">待入账善款<span class="live">实时</span></div><div class="mv" id="unr-mv">¥${s.unredeemed.toFixed(2)}</div></div>
  <div class="metric m-red"><div class="ml">累计已帮扶支出</div><div class="mv">¥${s.donated.toFixed(2)}</div></div>
  <div class="metric m-gray"><div class="ml">待帮扶结余</div><div class="mv">¥${s.undonated.toFixed(2)}</div></div>`;
}
function renderCost(){
const s = getSummary();
const raiseRate = (state.ledger.rateRaise!=null?state.ledger.rateRaise:3)/100;
const mgmtRate = (state.ledger.rateMgmt!=null?state.ledger.rateMgmt:10)/100;
const raise = (s.redeemed + s.unredeemed) * raiseRate;
const mgmt = s.redeemed * mgmtRate;
const total = raise + mgmt;
const execRate = s.redeemed>0 ? s.donated/s.redeemed*100 : 0;
const costRate = s.redeemed>0 ? raise/s.redeemed*100 : 0;
const pct = n => Math.min(n,100).toFixed(1)+"%";
$("cost-card").innerHTML = `
  <div class="cost-row">
    <div class="cl"><div class="ct">募捐成本（运输/仓储/人工）</div><div class="cd">回收运输、仓储、分拣人工等必要费用，按募集与待入账总额的 ${(raiseRate*100).toFixed(1)}% 计提</div></div>
    <div class="cv">¥${raise.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-row">
    <div class="cl"><div class="ct">管理费用</div><div class="cd">按累计募集善款的 ${(mgmtRate*100).toFixed(1)}% 计提，依章程及监管比例列支</div></div>
    <div class="cv">¥${mgmt.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-row total">
    <div class="cl"><div class="ct">成本合计</div><div class="cd">募捐成本 + 管理费用</div></div>
    <div class="cv">¥${total.toFixed(2)}<small>元</small></div>
  </div>
  <div class="cost-rate">
    <div class="rt"><div class="rl">善款帮扶执行率（已帮扶 ÷ 累计募集）</div><div class="rv">${pct(execRate)}</div></div>
    <div class="bar"><i style="width:${Math.min(execRate,100)}%"></i></div>
    <div class="rd">反映已募集善款的动用进度，结余将继续用于后续帮扶。</div>
  </div>
  <div class="cost-rate">
    <div class="rt"><div class="rl">募捐成本占募集比例</div><div class="rv">${pct(costRate)}</div></div>
    <div class="bar"><i style="width:${Math.min(costRate,100)}%"></i></div>
    <div class="rd">运输、仓储、分拣等必要费用，按监管比例据实列支。</div>
  </div>`;
}
function renderBatches(){
const list = gBatches();
const totalMoney = list.reduce((s,b)=>s+batchMoney(b),0);
const totalBk = list.reduce((s,b)=>s+batchBuckets(b),0);
$("batch-list").innerHTML = list.map(b=>`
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
    <div class="org">结余未入账桶数：${SPECS.map(sp=>`${sp}×${fmt(getSummary().leftSpec[sp])}`).join(" · ")}（对应「待入账善款」）</div>
  </div>`;
}
let rankRowsByKey = {};
function openRank(key){
const rows = rankRowsByKey[key];
if(!rows || !rows.length) return;
rows.sort((a,b)=>((b.date+" "+b.time)>(a.date+" "+a.time)?1:-1));
const r0 = rows[0];
const agg = {}; SPECS.forEach(s=>agg[s]=0);
rows.forEach(x=>{ if(agg[x.spec]!=null) agg[x.spec]+=x.buckets; });
const total = Object.values(agg).reduce((a,c)=>a+c,0);
const money = Object.entries(agg).reduce((sum,[sp,n])=>sum+n*PRICE_TABLE[sp].price,0);
const specRows = SPECS.map(sp=>{
  const n = agg[sp];
  return `<p>${sp} 空桶：<b>${fmt(n)}</b> 桶　·　约 ¥${(n*PRICE_TABLE[sp].price).toFixed(2)}</p>`;
}).join("");
$("sheet-title").innerHTML = `${r0.name} ${badges(r0)}`;
$("sheet-body").innerHTML = `
  <p>登记记录：${rows.length} 条　｜　${subLine(r0)}</p>
  ${specRows}
  <p>合计空桶：<b style="color:var(--red)">${fmt(total)}</b> 桶　｜　累计约捐 <b style="color:var(--red)">¥${money.toFixed(2)}</b></p>`;
$("mask").classList.add("show");
}
function openSheet(i){
const c = state.cases[i];
$("sheet-title").textContent = c.region;
$("sheet-body").innerHTML = `
  <p>编号：${c.id}</p>
  <p>${c.desc}</p>
  <p>帮扶金额：<b style="color:var(--red)">¥${fmt(c.money)}</b>　｜　资金来源：${c.source}</p>
  <p>状态：${c.status==='done'?'已由公益组织拨付到位':'待本批次汇总后统一拨付'}</p>`;
$("mask").classList.add("show");
}
function closeSheet(){ $("mask").classList.remove("show"); }
$("mask").addEventListener("click",e=>{ if(e.target===$("mask")) closeSheet(); });
document.querySelectorAll(".tab").forEach(t=>{
t.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.remove("on"));
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  t.classList.add("on");
  $("view-"+t.dataset.view).classList.add("active");
});
});
document.querySelectorAll(".board-filter .chip").forEach(ch=>{
ch.addEventListener("click",()=>{
  document.querySelectorAll(".board-filter .chip").forEach(x=>x.classList.remove("on"));
  ch.classList.add("on"); boardFilter = ch.dataset.filter; renderBoard();
});
});
$("kw-input").addEventListener("input", e=>{ boardKw = e.target.value; renderBoard(); });
document.querySelectorAll("#date-filter .chip").forEach(ch=>{
ch.addEventListener("click",()=>{
  document.querySelectorAll("#date-filter .chip").forEach(x=>x.classList.remove("on"));
  ch.classList.add("on"); dateMode = ch.dataset.date;
  $("custom-date").classList.toggle("show", dateMode==="custom");
  renderBoard();
});
});
$("date-start").addEventListener("change", e=>{ customStart = e.target.value; renderBoard(); });
$("date-end").addEventListener("change", e=>{ customEnd = e.target.value; renderBoard(); });
$("date-start").max = TODAY; $("date-end").max = TODAY;
document.querySelectorAll(".faq-q").forEach(q=>{
q.addEventListener("click",()=>q.parentElement.classList.toggle("open"));
});
function makeRecord(){
const time = nowTime();
const date = TODAY;
const buckets = 1+Math.floor(Math.random()*4);
const spec = SPECS[Math.floor(Math.random()*SPECS.length)];
const r = Math.random();
if(r<0.5){
  const name = surnames[Math.floor(Math.random()*surnames.length)]+sexes[Math.floor(Math.random()*2)];
  return {kind:"person", name, masked:false, phone:randPhone(), spec, date, buckets, time};
}
const masked = Math.random()<0.5;
let kind, pool;
if(r<0.72){ kind="enterprise"; pool = masked?entMasked:entPlain; }
else if(r<0.86){ kind="institution"; pool = masked?instMasked:instPlain; }
else { kind="individual"; pool = masked?indMasked:indPlain; }
const name = pool[Math.floor(Math.random()*pool.length)];
return {kind, name, masked, phone:randPhone(), spec, date, buckets, time};
}
function pushNewRecord(){
const rec = makeRecord();
let exist = state.board.find(b=>b.phone===rec.phone);
if(exist){ exist.buckets+=rec.buckets; exist.time=rec.time; exist.date=rec.date; }
else state.board.push(rec);
state.feeds.unshift(rec);
if(state.feeds.length>12) state.feeds.pop();
lastTick = nowTime();
renderStats(); renderFeeds(); renderBoard(); renderBoardSummary(); renderBatches(); renderGivingSummary(); renderCost();
const um=$("unr-mv"); if(um){ um.classList.remove("pop"); void um.offsetWidth; um.classList.add("pop"); }
const sb=$("stat-buckets"); sb.classList.remove("pop"); void sb.offsetWidth; sb.classList.add("pop");
}
(function initFeeds(){
const multiSpec = [
  {kind:"person", name:"李女士", masked:false, phone:"13811239988", spec:"6.8L", date:TODAY, buckets:52, time:"11-27 10:35"},
  {kind:"person", name:"李女士", masked:false, phone:"13811239988", spec:"15L", date:TODAY, buckets:38, time:"11-27 10:22"},
  {kind:"enterprise", name:"**商贸有限公司", masked:true, phone:"13811239977", spec:"16.8L", date:TODAY, buckets:41, time:"11-27 10:08"},
  {kind:"individual", name:"老王粮油店", masked:false, phone:"13811239966", spec:"15L", date:TODAY, buckets:27, time:"11-27 09:54"},
  {kind:"institution", name:"密云区实验中学", masked:false, phone:"13811239955", spec:"6.8L", date:TODAY, buckets:33, time:"11-27 09:41"},
];
state.feeds = state.feeds.concat(multiSpec);
for(let i=0;i<6;i++) state.feeds.push(makeRecord());
})();
renderStats(); renderFeeds(); renderBoard(); renderBoardSummary(); renderCases(); renderBatches(); renderGivingSummary(); renderCost();
setInterval(pushNewRecord, 9000);

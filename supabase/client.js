/* ============================================================
 * AXH · Supabase 数据接口层（无框架、纯 fetch，可直接挂到页面）
 * 依赖：supabase/schema.sql 已在 Supabase SQL Editor 执行成功
 * 用法：
 *   <script src="./supabase/config.js"></script>
 *   <script src="./supabase/client.js"></script>
 *   然后 await AXH_SB.getState() / await AXH_SB.addRecord({...})
 * ============================================================ */
(function (w) {
  var cfg = w.AXH_SB_CONFIG || {};
  var base = String(cfg.url || "").replace(/\/+$/, "");
  var REST = base + "/rest/v1";
  var AUTH = base + "/auth/v1";

  var session = null; // { access_token, refresh_token }
  try {
    var raw = w.localStorage.getItem("axh_sb_session");
    if (raw) session = JSON.parse(raw);
  } catch (e) {}

  function key() { return cfg.anonKey || ""; }
  function token() { return (session && session.access_token) || cfg.anonKey || ""; }
  function headers(extra) {
    var h = {
      apikey: key(),
      Authorization: "Bearer " + token(),
      "Content-Type": "application/json",
      Prefer: "return=representation"
    };
    for (var k in extra || {}) h[k] = extra[k];
    return h;
  }
  function q(v) { return encodeURIComponent(String(v)); }

  async function rest(path, opts) {
    opts = opts || {};
    var res = await fetch(REST + path, {
      method: opts.method || "GET",
      headers: headers(opts.headers),
      body: opts.body == null ? undefined : JSON.stringify(opts.body)
    });
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) {
      var msg = data && data.message ? data.message : "HTTP " + res.status;
      throw new Error("[AXH_SB] " + msg);
    }
    return data;
  }

  async function rpc(fn, args) {
    var res = await fetch(REST + "/rpc/" + fn, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(args || {})
    });
    var data = await res.json().catch(function () { return null; });
    if (!res.ok) throw new Error("[AXH_SB] rpc " + fn + " 失败：HTTP " + res.status);
    return data;
  }

  /* ---------- 登录（Supabase Auth，邮箱 + 密码） ---------- */
  async function signIn(email, password) {
    var res = await fetch(AUTH + "/token?grant_type=password", {
      method: "POST",
      headers: { apikey: key(), "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    });
    var data = await res.json();
    if (!res.ok) throw new Error("[AXH_SB] 登录失败：" + (data.error_description || data.msg || res.status));
    session = { access_token: data.access_token, refresh_token: data.refresh_token };
    try { w.localStorage.setItem("axh_sb_session", JSON.stringify(session)); } catch (e) {}
    return session;
  }
  function signOut() {
    session = null;
    try { w.localStorage.removeItem("axh_sb_session"); } catch (e) {}
  }
  function isSignedIn() { return !!(session && session.access_token); }

  /* ---------- 读：汇总（走数据库函数，口径与前端一致） ---------- */
  function getSummary() { return rpc("get_recycle_summary"); }

  /* ---------- 读：全量状态（映射成前端现有结构） ---------- */
  async function getState() {
    var p1 = rest("/recycle_record?select=*&order=record_date.desc,created_at.desc");
    var p2 = rest("/donate_batch?select=*&order=batch_date.desc");
    var p3 = rest("/help_target?select=*&order=code.desc");
    var p4 = rest("/sys_config?select=key,value");
    var r = await Promise.all([p1, p2, p3, p4]);
    var conf = {};
    (r[3] || []).forEach(function (row) { conf[row.key] = row.value; });
    return {
      board: (r[0] || []).map(function (x) {
        return { id: x.id, kind: x.kind, name: x.name, masked: x.masked,
          phone: x.phone, spec: x.spec, buckets: x.buckets,
          date: x.record_date, time: x.record_time };
      }),
      cases: (r[2] || []).map(function (x) {
        return { id: x.id, code: x.code, region: x.region, status: x.status,
          desc: x.description, money: Number(x.amount), source: x.source, date: x.public_date };
      }),
      batches: (r[1] || []).map(function (x) {
        return { id: x.id, time: x.batch_date, items: x.items, org: x.org, note: x.note };
      }),
      ledger: {
        bucketsBySpec: conf.buckets_by_spec || { "6.8L": 0, "15L": 0, "16.8L": 0 },
        rateRaise: Number(conf.rate_raise == null ? 3 : conf.rate_raise),
        rateMgmt: Number(conf.rate_mgmt == null ? 10 : conf.rate_mgmt)
      }
    };
  }

  /* ---------- 写：回收登记（需登录） ---------- */
  function addRecord(r) {
    return rest("/recycle_record", { method: "POST", body: {
      kind: r.kind, name: r.name, masked: !!r.masked, phone: r.phone,
      spec: r.spec, buckets: Number(r.buckets), record_date: r.date, record_time: r.time || "" } });
  }
  function updateRecord(id, r) {
    return rest("/recycle_record?id=eq." + q(id), { method: "PATCH", body: {
      kind: r.kind, name: r.name, masked: !!r.masked, phone: r.phone,
      spec: r.spec, buckets: Number(r.buckets), record_date: r.date, record_time: r.time || "" } });
  }
  function delRecord(id) { return rest("/recycle_record?id=eq." + q(id), { method: "DELETE" }); }

  /* ---------- 写：捐赠批次 ---------- */
  function addBatch(b) {
    return rest("/donate_batch", { method: "POST", body: {
      batch_date: b.time, items: b.items, org: b.org || "", note: b.note || "" } });
  }
  function updateBatch(id, b) {
    return rest("/donate_batch?id=eq." + q(id), { method: "PATCH", body: {
      batch_date: b.time, items: b.items, org: b.org || "", note: b.note || "" } });
  }
  function delBatch(id) { return rest("/donate_batch?id=eq." + q(id), { method: "DELETE" }); }

  /* ---------- 写：帮扶对象 ---------- */
  function addCase(c) {
    return rest("/help_target", { method: "POST", body: {
      code: c.code || c.id || "", region: c.region, status: c.status || "wait",
      description: c.desc || "", amount: Number(c.money || 0),
      source: c.source || "", public_date: c.date || "待公示" } });
  }
  function updateCase(id, c) {
    return rest("/help_target?id=eq." + q(id), { method: "PATCH", body: {
      code: c.code || c.id || "", region: c.region, status: c.status || "wait",
      description: c.desc || "", amount: Number(c.money || 0),
      source: c.source || "", public_date: c.date || "待公示" } });
  }
  function delCase(id) { return rest("/help_target?id=eq." + q(id), { method: "DELETE" }); }

  /* ---------- 写：计提比例 / 台账存量 ---------- */
  function setConfig(k, v) {
    return rest("/sys_config", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: [{ key: k, value: v }]
    });
  }

  /* ---------- 写：操作日志 ---------- */
  function log(action, detail) {
    return rest("/operate_log", { method: "POST", body: [{ action: action, detail: detail || "" }] });
  }
  function getLogs(limit) {
    return rest("/operate_log?select=*&order=created_at.desc&limit=" + (limit || 50));
  }

  function isConfigured() { return !!(cfg.url && cfg.anonKey); }

  w.AXH_SB = {
    isConfigured: isConfigured,
    signIn: signIn, signOut: signOut, isSignedIn: isSignedIn,
    getSummary: getSummary, getState: getState,
    addRecord: addRecord, updateRecord: updateRecord, delRecord: delRecord,
    addBatch: addBatch, updateBatch: updateBatch, delBatch: delBatch,
    addCase: addCase, updateCase: updateCase, delCase: delCase,
    setConfig: setConfig, log: log, getLogs: getLogs
  };
})(window);

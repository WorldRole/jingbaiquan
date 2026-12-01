/* ============================================================
 * 公示页后端引导脚本（放在 app.js 之后加载）
 * 行为：
 *   - 未配置 supabase/config.js 时：静默返回，页面继续用内置演示数据
 *   - 已配置时：拉取 Supabase 数据覆盖 state，关闭演示模拟刷新，每 60 秒同步一次
 * ============================================================ */
(function () {
  var hasAPI = !!(window.AXH_SB && AXH_SB.isConfigured());
  if (!hasAPI) { console.log("[AXH] 未配置 Supabase，继续使用演示数据"); return; }

  // API 模式下关闭 app.js 的演示模拟推送（每 9 秒一条假数据）
  for (var i = 1; i < 10000; i++) clearInterval(i);
  window.pushNewRecord = function () {};

  function applyState(st) {
    if (st.board && st.board.length) state.board = st.board;
    if (st.cases && st.cases.length) state.cases = st.cases;
    if (st.batches && st.batches.length) state.batches = st.batches;
    if (st.ledger) {
      if (st.ledger.bucketsBySpec) state.ledger.bucketsBySpec = st.ledger.bucketsBySpec;
      if (st.ledger.rateRaise != null) state.ledger.rateRaise = st.ledger.rateRaise;
      if (st.ledger.rateMgmt != null) state.ledger.rateMgmt = st.ledger.rateMgmt;
    }
    state.feeds = state.board.slice(0, 10);
  }

  function renderAllPage() {
    renderStats(); renderFeeds(); renderBoard(); renderBoardSummary();
    renderCases(); renderBatches(); renderGivingSummary(); renderCost();
  }

  async function pull(first) {
    try {
      var st = await AXH_SB.getState();
      applyState(st);
      renderAllPage();
      if (first) {
        var badge = document.querySelector(".topbar .live");
        if (badge) badge.innerHTML = '<span class="dot"></span>实时同步中';
      }
    } catch (e) {
      console.warn("[AXH] 后端读取失败，保留当前数据", e);
    }
  }

  pull(true);
  setInterval(function () { pull(false); }, 60000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) pull(false);
  });
})();

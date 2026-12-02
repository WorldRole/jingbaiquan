/* 已废弃（保留文件仅为兼容旧版 index.html 的引用）
 * 数据同步逻辑已并入 app.js：直连 Supabase 读取 recycle_record /
 * donate_batch / help_target / sys_config / bucket_price，金额按
 * 单据快照价 snap_price 计算，与后台台账口径一致。
 * 注意：这里不要再 clearInterval 或覆盖 state，否则会打断 app.js 的同步轮询。
 * ============================================================ */
console.log("[AXH] boot.js 已废弃，同步逻辑见 app.js");

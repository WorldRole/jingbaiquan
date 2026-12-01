/* ============================================================
 * Supabase 连接配置
 * 填入 url 与 anonKey 并提交，网站刷新即进入「在线模式」，无需改任何页面代码
 * 取值位置：Supabase 控制台 → Project Settings → API
 * anon key 本就是公开键，受 RLS 保护，可安全提交
 * 两项留空 = 演示模式（localStorage 数据，后台密码 8888）
 * ============================================================ */
window.AXH_SB_CONFIG = {
  url: "",        // 形如 https://abcdefghijk.supabase.co
  anonKey: "",    // anon public key
  adminEmail: ""  // 后台管理员邮箱，仅作提示用
};

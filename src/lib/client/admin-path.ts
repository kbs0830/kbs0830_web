// 站長後台的路徑（/admin、/admin/…）。訪客參觀 /demo/admin 不算（那是公開頁，照樣計入）。
// 全站共用的回報元件（造訪計數 VisitBeacon、在線人數 Presence、Web Vitals）在後台不送：伺服器本來就丟掉（web-vitals 回 204、站長的瀏覽器標了「不是真人」），
// 還讓後台每一頁多 3～5 個請求＋每 30 秒一次心跳；在線人數也不該把站長自己算進去（維運看板 /admin/wall 一直開著，永遠多 1 人）。2026-12-03
export const isAdminPath = (pathname: string) => pathname === "/admin" || pathname.startsWith("/admin/");

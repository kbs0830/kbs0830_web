"use strict";

// 「這個連線真正是從哪個位址連進來的」（2026-12-04 資安檢查）。
// 後台門禁（src/features/admin/lib/auth.ts 的 isLocalRequest）以前只看「沒有 cf-connecting-ip／cf-ipcountry」就當本機放行；
// 但前門監聽所有網卡、防火牆又開了 3000，區網內任何裝置直連 http://<桌機區網 IP>:3000/admin 都沒帶那兩個標頭 → 被當成站長。
// 現在前門（scripts/server.js、lib/front-door.js）一律用 socket 的真實對端位址蓋掉這個標頭，不管外面送什麼；
// 門禁再看這個位址是不是 loopback／Tailscale／ADMIN_LOCAL_NETS。標頭只有「前門蓋的」才可信，所以兩個入口都一定要呼叫 setPeerHeader。
const PEER_HEADER = "x-kbs-peer";

/**
 * 把 headers（物件）裡的 PEER_HEADER 換成 socket 的對端位址（外面送來的一律蓋掉；拿不到位址就刪掉，門禁會當成不可信）
 * @param {Record<string, string | string[] | undefined>} headers
 * @param {{ remoteAddress?: string } | undefined} socket
 */
function setPeerHeader(headers, socket) {
  if (socket && socket.remoteAddress) headers[PEER_HEADER] = socket.remoteAddress;
  else delete headers[PEER_HEADER];
  return headers;
}

module.exports = { PEER_HEADER, setPeerHeader };

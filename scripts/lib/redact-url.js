// 寫進 log 的網址把 ?k=（/radar/live 的直播金鑰）遮掉（2026-12-03）。其他參數照舊，路徑不動。CommonJS，不要改成 ESM。
"use strict";

/** @param {unknown} url */
const redactUrl = (url) => String(url ?? "").replace(/([?&])k=[^&#]*/g, "$1k=***");

module.exports = { redactUrl };

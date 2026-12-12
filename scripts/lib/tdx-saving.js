// @ts-check
const { twDate } = require("./tw-time");

// ===== 省點數模式（2026-12-13）— 調整數字只改這一區 =====
// 原因：TDX 基礎會員每月 3 點，12/13 已用 2,591 次＝2 點（≥2.4 點＝80%），用到 105% 帳號當月全停。
// 使用者原話：「讓他資料更新速度變成3天一次之類的！然後1/1以後再重新刷次數」「就是還要留一點點給我實驗，刷新速度再久一點沒關係」。
// 做法：到 SAVING_UNTIL（台灣日期，含）之前，所有 TDX 即時快取至少 SAVING_TTL_MS（7 天）才重抓；建置腳本直接跳過（TDX_FORCE=1 可手動強制）。
//   另有當月硬上限 MONTH_CAPS：網站＋腳本合計本月（台灣月份）呼叫次數或傳輸量達上限就不再打網路，一律給快取；換月自動歸零。
//   12 月：基礎 3 點、已用 ≥2.4、105%（3.15 點）全停 → 留給網站與使用者手動實驗的約剩 0.75 點；其中一半當預備，
//   所以上限 40 次（舊 PTX 計點 ≤0.08 點）＋20 MB（≤0.04 點）。計數從這份紀錄開始記的那天起算（TDX 後台的 2,591 次不在內）。
// 1/1 以後由總機看 logs/tdx-usage.json（node scripts/tdx-usage.js）決定要不要改 SAVING_UNTIL／TTL／上限；沒改就自動恢復各功能原本的 TTL。
const SAVING_UNTIL = "2026-12-31";
const SAVING_TTL_MS = 7 * 24 * 3600_000;

/** 省點數模式開著嗎（台灣日期到 SAVING_UNTIL 為止） @param {number} [now] */
const savingActive = (now = Date.now()) => twDate(now) <= SAVING_UNTIL;


module.exports = { SAVING_UNTIL, SAVING_TTL_MS, savingActive };

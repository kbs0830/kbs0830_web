// 讓元件回報「使用數據」事件的入口（2026-12-04）：只丟一個 window 事件，不 import 追蹤程式本體，
// 所以放進交通頁的共用元件也不會多一個 byte 的打包大小；沒有追蹤程式在聽（後台、站長不計入、還沒 idle）就什麼都不會發生。
// 事件格式見 features/stats/lib/usage-shared.ts。只能傳「從選單選的」文字，不能傳使用者自己打的字。
export const TRACK_EVENT = "kbs-track";

/** 交通頁：選好的起訖站（站名來自選單） */
export function trackRoute(from: string, to: string) {
  if (from && to && from !== to) window.dispatchEvent(new CustomEvent(TRACK_EVENT, { detail: ["r", from, to] }));
}

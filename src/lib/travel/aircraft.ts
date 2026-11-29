// 航班機型紀錄——自己維護的航迷小筆記，不是自動產生的資料。
//
// key 是航班代碼（要對應 lib/travel/flights.ts 的 FLIGHTS 裡已經有的代碼，
// 打錯或打一個不存在的代碼不會報錯，只是網站上不會顯示出來）。
// value 是機型，格式自由，想到什麼就填什麼，例如：
//   "A350-900"
//   "787-9（長榮彩繪機）"
//   "777-300ER"
//
// 想到就直接在下面加一行，存檔、push 上去（或本機重新 build）就會生效。
// 不知道某航班的機型就不用填，網站上會照舊只顯示航班代碼。

export const aircraftByFlight: Record<string, string> = {
  // 2026-11-29 上網查「這個航班號通常用什麼機型」（TODO「機型」，使用者選「只標通常機型」）：不是你搭的那一班的實際機型，所以都標「通常」。
  // 只填多個航班追蹤網站說法一致的；BR107（A330-300／A321 各說各的）這類不一致的先不填。實際搭的機型你給我再改掉。
  UA837: "737-800（通常）",
  BR119: "A321（通常）",
  UA871: "777-300ER（通常）",
  CI138: "737-800（通常）",
  IT720: "A320（通常）",
};

// /flights 頁用這個把航班代碼轉成「代碼(機型)」的顯示字串；
// 對照表裡查不到的代碼（還沒填、或打錯字）就照原樣顯示代碼本身，不會噴錯。
export function formatFlightCode(code: string): string {
  const aircraft = aircraftByFlight[code];
  return aircraft ? `${code}(${aircraft})` : code;
}

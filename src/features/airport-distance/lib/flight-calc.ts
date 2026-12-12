// 機場距離與飛行時間的計算（TODO J5／V3）：/tools/airport-distance 的互動工具（瀏覽器算）跟熱門航線頁（伺服器靜態產生）共用，數字只算一次。

const EARTH_KM = 6371;
const CRUISE_KMH = 800; // 噴射客機的平均地速，粗估用
const TAXI_H = 0.5; // 起降、滑行多出來的時間
const KM_PER_MILE = 1.609344;

/** 大圓距離（公里）：地球表面兩點最短的路線，球面近似 */
export function greatCircleKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** 粗估飛行時間（小時）：距離 ÷ 800 km/h ＋ 0.5 小時；不含風向（往東通常比較快） */
export const flightHours = (km: number) => km / CRUISE_KMH + TAXI_H;

/** 2.1667 小時 → 「2 小時 10 分」 */
export const hm = (h: number, lang: "zh" | "en" | "ja" = "zh") => {
  const total = Math.round(h * 60);
  return lang === "en" ? `${Math.floor(total / 60)} h ${total % 60} min` : lang === "ja" ? `${Math.floor(total / 60)}時間${total % 60}分` : `${Math.floor(total / 60)} 小時 ${total % 60} 分`;
};

export const kmToMiles = (km: number) => km / KM_PER_MILE;

/** 同一頁所有距離（km、mi）都用這個取整到十位，避免同一條航線上下寫 2,988 跟 2,990（2026-12-13） */
export const roundDist = (n: number) => Math.round(n / 10) * 10;

/**
 * 「幾點到」：起飛當地時間（當天幾點幾分）＋飛行時間＋兩地時差 → 降落當地時間（2026-12-02）。
 * 台灣（UTC+8）、日本（UTC+9）都沒有夏令時間，所以只收「當天的時鐘」就夠，不用日期。
 * days：0 同一天、1 隔天（跨午夜）、-1 前一天（日本→台灣深夜起飛不會發生，但往西飛回溯 1 小時時可能）。
 */
export function arrivalClock(depMinutes: number, flightMin: number, depUtcOffset: number, arrUtcOffset: number) {
  const total = depMinutes + Math.round(flightMin) + (arrUtcOffset - depUtcOffset) * 60;
  const days = Math.floor(total / 1440);
  const clock = ((total % 1440) + 1440) % 1440;
  return { clock, days, hh: Math.floor(clock / 60), mm: clock % 60 };
}

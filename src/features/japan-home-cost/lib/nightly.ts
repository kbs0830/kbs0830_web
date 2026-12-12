// 換算每晚成本（2026-12-13，麻糬 F-02）：年持有成本 ÷ 一年住幾晚，跟飯店一晚價格比。純函式、不碰 DOM；
// 年持有成本只含稅金＋管理費＋修繕積立金（＋使用者填的每年其他），不含房貸利息、水電、折舊。這是假設試算，不是報價。
export const NIGHTS_MAX = 365;
export const DEFAULT_NIGHTS = 30;
/** 福岡商務飯店一晚的範例值（日圓）；訪客自己改（使用者 2026-12-13 決定：自填、先放範例值） */
export const DEFAULT_HOTEL = 10_000;

const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** 每晚等效成本；0 晚（或不合法）沒有意義，回 null 而不是 Infinity */
export function perNight(yearCost: number, nights: number): number | null {
  const y = safe(yearCost);
  const n = Math.floor(safe(nights));
  return n > 0 ? y / n : null;
}

/** 住超過幾晚比飯店划算（整數）：年成本 ÷ 飯店價 無條件捨去；飯店價 0 或不合法回 null（沒有交叉點）。
 *  剛好等於 N 晚時兩邊一樣貴，所以是「超過 N 晚」。 */
export function breakEvenNights(yearCost: number, hotel: number): number | null {
  const h = safe(hotel);
  if (h <= 0) return null;
  return Math.floor(safe(yearCost) / h);
}

export type NightlyVerdict =
  | { kind: "noHotel" }
  | { kind: "noNights" }
  | { kind: "never"; breakEven: number } // 一年住滿 365 晚也不划算
  | { kind: "pricier"; per: number; diff: number; breakEven: number }
  | { kind: "cheaper"; per: number; diff: number; breakEven: number };

export function nightlyVerdict(yearCost: number, nights: number, hotel: number): NightlyVerdict {
  const be = breakEvenNights(yearCost, hotel);
  if (be === null) return { kind: "noHotel" };
  const per = perNight(yearCost, nights);
  if (per === null) return { kind: "noNights" };
  if (be >= NIGHTS_MAX) return { kind: "never", breakEven: be };
  const diff = Math.abs(safe(hotel) - per);
  return per < safe(hotel) ? { kind: "cheaper", per, diff, breakEven: be } : { kind: "pricier", per, diff, breakEven: be };
}

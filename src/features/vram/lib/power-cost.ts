// 家裡電腦架站的電費（TODO J11，2026-11-25）。瀏覽器端算。
// 電價不寫死：台電是累進費率、夏月非夏月不同，最準的是「自己帳單的總金額 ÷ 用電度數」，所以讓使用者自己填。

export function powerCost(avgWatts: number, hoursPerDay: number, pricePerKwh: number) {
  if (!(avgWatts > 0) || !(hoursPerDay > 0) || !(pricePerKwh > 0)) return null;
  const kwhPerMonth = (avgWatts * hoursPerDay * 30) / 1000;
  const perMonth = kwhPerMonth * pricePerKwh;
  return { kwhPerMonth, kwhPerYear: kwhPerMonth * 12, perMonth, perYear: perMonth * 12 };
}

/** 幾個月後自己架比租 VPS 划算（硬體已經有的話是 0；電費比月租還貴就回 null） */
export function breakEvenMonths(hardwareCost: number, powerPerMonth: number, vpsPerMonth: number): number | null {
  const saving = vpsPerMonth - powerPerMonth;
  if (saving <= 0) return null;
  return Math.ceil(Math.max(0, hardwareCost) / saving);
}

export interface FieldRange {
  min: number;
  max: number;
  /** 空白或不是數字時用的值 */
  fallback: number;
}

/** 電費計算機各欄位的合理範圍（超出就夾住並就地提示，不靜默改算） */
export const POWER_RANGES = {
  watts: { min: 1, max: 10000, fallback: 80 },
  hours: { min: 1, max: 24, fallback: 24 },
  price: { min: 0.1, max: 100, fallback: 3.5 },
  vps: { min: 0, max: 1_000_000, fallback: 300 },
  hw: { min: 0, max: 100_000_000, fallback: 0 },
} as const satisfies Record<string, FieldRange>;

export type FieldNote = "empty" | "low" | "high" | null;

/** 字串 → 夾進範圍的數字；回傳實際用來算的值，以及有沒有被改（結果永遠是有限、不為負的數字） */
export function clampField(raw: string, range: FieldRange): { value: number; note: FieldNote } {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const n = cleaned === "" ? Number.NaN : Number(cleaned);
  if (!Number.isFinite(n)) return { value: range.fallback, note: "empty" };
  if (n < range.min) return { value: range.min, note: "low" };
  if (n > range.max) return { value: range.max, note: "high" };
  return { value: n, note: null };
}

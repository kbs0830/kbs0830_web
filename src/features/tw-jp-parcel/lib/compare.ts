import { AIR, EMS_BASE_YEN, EMS_MAX_KG, EMS_STEPS, EPACKET, MAX_KG, METHOD_ORDER, METHODS, SEA, STEP_KG, VOLUME_DIVISOR, type MethodId } from "@/features/tw-jp-parcel/data/rates";

// 台灣寄日本包裹運費比較（純函式、有單元測試）。價格全在 data/rates.ts（官網原文＋出處＋查證日）。

export interface Dims {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface Parcel {
  /** 實際重量（公斤），0.5 刻度 */
  kg: number;
  /** 選填：外箱尺寸，算材積重量（長×寬×高÷6,000） */
  dims?: Dims | null;
}

export type Priority = "cheap" | "fast";

export interface Quote {
  id: MethodId;
  name: string;
  /** 運費（新臺幣）；超過限重或尺寸時是 null */
  yen: number | null;
  /** 計費重量（公斤） */
  billedKg: number;
  daysMin: number;
  daysMax: number;
  /** 不能用的原因（超過限重、尺寸），能用是 null */
  blocked: string | null;
}

const ceilTo = (x: number, unit: number) => Math.ceil(x / unit - 1e-9) * unit;
const round2 = (n: number) => Math.round(n * 100) / 100;

export const clampKg = (n: number) => (Number.isFinite(n) ? Math.min(MAX_KG, Math.max(STEP_KG, Math.round(n / STEP_KG) * STEP_KG)) : STEP_KG);

export const volumeKg = (d: Dims | null | undefined): number => {
  if (!d) return 0;
  const { lengthCm: l, widthCm: w, heightCm: h } = d;
  if (![l, w, h].every((v) => Number.isFinite(v) && v > 0)) return 0;
  return (l * w * h) / VOLUME_DIVISOR;
};

/** 國際包裹與快捷的計費重量：實際重量與材積重量取較重者，進位到 0.5 公斤 */
export const billedKgOf = (p: Parcel): number => ceilTo(Math.max(p.kg, volumeKg(p.dims)), STEP_KG);

/** 國際航空包裹：起重 0.5 公斤 425，每續重 0.5 公斤 55 */
export const airYen = (billedKg: number): number => AIR.baseYen + (Math.max(1, Math.round(billedKg / AIR.stepKg)) - 1) * AIR.stepYen;
/** 國際水陸包裹：起重 1 公斤 400，每續重 1 公斤 70，不足 1 公斤以 1 公斤計 */
export const seaYen = (billedKg: number): number => SEA.baseYen + (Math.max(1, Math.ceil(billedKg - 1e-9)) - 1) * SEA.stepYen;
/** EMS（亞洲其他、商品價）：0.5 公斤 450，之後每 0.5 公斤依區間加 80／70／60／50 */
export const emsYen = (billedKg: number): number => {
  const steps = Math.max(1, Math.round(billedKg / 0.5));
  let yen = EMS_BASE_YEN;
  for (let i = 2; i <= steps; i++) {
    const kg = i * 0.5;
    const band = EMS_STEPS.find((b) => kg <= b.upToKg) ?? EMS_STEPS[EMS_STEPS.length - 1];
    yen += band.stepYen;
  }
  return yen;
};
/** 國際 e 小包（亞洲區）：起重 100 公克 100，每續重 100 公克 20；以實際重量計（官網未提材積） */
export const epacketYen = (kg: number): number => EPACKET.baseYen + (Math.max(1, Math.ceil((kg * 1000) / EPACKET.stepG - 1e-9)) - 1) * EPACKET.stepYen;

const fits = (d: Dims | null | undefined, maxSide: number, maxSum: number) => {
  if (!d) return true;
  const sides = [d.lengthCm, d.widthCm, d.heightCm];
  if (!sides.every((v) => Number.isFinite(v) && v > 0)) return true;
  return Math.max(...sides) <= maxSide && sides.reduce((a, b) => a + b, 0) <= maxSum;
};
/** 航空／水陸／EMS 的尺寸限制（代碼 1）：任一邊 ≤ 150 公分，長＋（寬＋高）×2 ≤ 300 公分 */
const fitsParcelSize = (d: Dims | null | undefined) => {
  if (!d) return true;
  const s = [d.lengthCm, d.widthCm, d.heightCm].filter((v) => Number.isFinite(v) && v > 0);
  if (s.length < 3) return true;
  const len = Math.max(...s);
  const girth = s.reduce((a, b) => a + b, 0) - len;
  return len <= 150 && len + girth * 2 <= 300;
};

export function quotes(p: Parcel): Quote[] {
  const kg = clampKg(p.kg);
  const billed = billedKgOf({ ...p, kg });
  return METHOD_ORDER.map((id): Quote => {
    const m = METHODS[id];
    const base = { id, name: m.name, daysMin: m.daysMin, daysMax: m.daysMax };
    if (id === "epacket") {
      if (kg > EPACKET.maxKg) return { ...base, yen: null, billedKg: kg, blocked: `e 小包每件限 ${EPACKET.maxKg} 公斤` };
      if (!fits(p.dims, EPACKET.maxSideCm, EPACKET.maxSumCm)) return { ...base, yen: null, billedKg: kg, blocked: "尺寸超過：最長邊 60 公分、長寬高合計 90 公分" };
      return { ...base, yen: epacketYen(kg), billedKg: kg, blocked: null };
    }
    const maxKg = id === "ems" ? EMS_MAX_KG : m.maxKg;
    if (billed > maxKg) return { ...base, yen: null, billedKg: billed, blocked: `計費重量 ${billed} 公斤，超過每件 ${maxKg} 公斤` };
    if (!fitsParcelSize(p.dims)) return { ...base, yen: null, billedKg: billed, blocked: "尺寸超過：任一邊 150 公分、長度加周圍 300 公分" };
    const yen = id === "air" ? airYen(billed) : id === "sea" ? seaYen(billed) : emsYen(billed);
    return { ...base, yen, billedKg: billed, blocked: null };
  });
}

export interface Comparison {
  quotes: Quote[];
  usable: Quote[];
  cheapest: Quote | null;
  fastest: Quote | null;
  /** 兩者是同一個（最快也最便宜）：沒有取捨 */
  same: boolean;
}

export function compare(p: Parcel): Comparison {
  const all = quotes(p);
  const usable = all.filter((q) => q.yen != null);
  const cheapest = [...usable].sort((a, b) => a.yen! - b.yen! || a.daysMax - b.daysMax)[0] ?? null;
  const fastest = [...usable].sort((a, b) => a.daysMin - b.daysMin || a.daysMax - b.daysMax || a.yen! - b.yen!)[0] ?? null;
  return { quotes: all, usable, cheapest, fastest, same: !!cheapest && cheapest.id === fastest?.id };
}

export const nt = (n: number) => `NT$ ${Math.round(n).toLocaleString("en-US")}`;
export const daysText = (q: { daysMin: number; daysMax: number }) => `${q.daysMin}–${q.daysMax} 天`;
export const kgText = (kg: number) => `${round2(kg)} 公斤`;

/** 預算與時限：回傳符合條件的方式（沒設就全部） */
export function within(c: Comparison, opts: { budget?: number | null; maxDays?: number | null }): Quote[] {
  return c.usable.filter((q) => (opts.budget ? q.yen! <= opts.budget : true) && (opts.maxDays ? q.daysMax <= opts.maxDays : true));
}

/** 一句白話結論 */
export function verdict(c: Comparison, p: Parcel, opts: { budget?: number | null; maxDays?: number | null } = {}): string {
  const kg = clampKg(p.kg);
  if (!c.cheapest || !c.fastest) return `${kgText(kg)}超過所有方式的限重（每件 30 公斤），要分開寄，或詢價民營快遞。`;
  const ok = within(c, opts);
  const constrained = !!(opts.budget || opts.maxDays);
  if (constrained) {
    if (ok.length === 0) return "你設的預算與時限沒有任何方式同時符合，放寬其中一項看看。";
    const best = [...ok].sort((a, b) => a.yen! - b.yen!)[0];
    return `符合你條件裡最便宜的是「${best.name}」：${nt(best.yen!)}，約 ${daysText(best)}。`;
  }
  if (c.same) return `${kgText(kg)}寄日本，「${c.cheapest.name}」又快又便宜：${nt(c.cheapest.yen!)}，約 ${daysText(c.cheapest)}。`;
  const extra = c.fastest.yen! - c.cheapest.yen!;
  return `${kgText(kg)}寄日本，最便宜是「${c.cheapest.name}」${nt(c.cheapest.yen!)}（約 ${daysText(c.cheapest)}）；最快是「${c.fastest.name}」${nt(c.fastest.yen!)}（約 ${daysText(c.fastest)}），快的要多付 ${nt(extra)}。`;
}

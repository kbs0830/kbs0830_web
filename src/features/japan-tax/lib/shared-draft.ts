// 兩個分頁（消費稅換算、退稅試算）共用的「剛輸入的金額」（2026-12-13，使用者實玩：切到退稅分頁金額被丟掉、重置預設）。
// 兩個計算機同時掛在頁面上（沒選的分頁只是 hidden），各自的 state 互相看不到，所以放 module 層級：消費稅那邊每次改動就寫進來，
// 退稅試算在「使用者還沒自己改過」時直接用這份。只在瀏覽器用。
import type { TaxMode, TaxRate } from "@/features/japan-tax/lib/japan-tax";

export type TaxDraft = { price: string; mode: TaxMode; rate: TaxRate };

let draft: TaxDraft | null = null;
const subs = new Set<() => void>();

export const subscribeDraft = (cb: () => void) => {
  subs.add(cb);
  return () => void subs.delete(cb);
};
export const getDraft = () => draft;
export const getServerDraft = (): TaxDraft | null => null;
export function setDraft(d: TaxDraft) {
  if (draft && draft.price === d.price && draft.mode === d.mode && draft.rate === d.rate) return;
  draft = d;
  for (const cb of subs) cb();
}

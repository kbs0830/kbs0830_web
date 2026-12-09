import type { Level, Verdict } from "@/features/power-bank/lib/rules";

// 結果的符號與顏色：計算器（client）跟速查／航空公司清單（server）共用，所以不放在 "use client" 檔裡
// ✓ 用唯一強調色、△ 一般字色、✕ 才用 --warn（出事了的狀態）
export const MARK: Record<Level, { sym: string; zh: string; ja: string; cls: string }> = {
  ok: { sym: "✓", zh: "可以帶", ja: "持込可", cls: "text-(--accent)" },
  ask: { sym: "△", zh: "先問航空公司", ja: "要確認", cls: "text-(--text)" },
  over: { sym: "✕", zh: "超過數量", ja: "個数超過", cls: "text-(--warn)" },
  banned: { sym: "✕", zh: "不能帶", ja: "持込不可", cls: "text-(--warn)" },
};

export const VERDICT_MARK: Record<Verdict, { sym: string; zh: string; ja: string; cls: string }> = {
  ok: { sym: "✓", zh: "可以", ja: "可", cls: "text-(--accent)" },
  ask: { sym: "△", zh: "官網沒寫明，請洽", ja: "要確認", cls: "text-(--text)" },
  no: { sym: "✕", zh: "不行", ja: "不可", cls: "text-(--warn)" },
};

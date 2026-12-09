import type { Level } from "@/features/taiwan-customs/lib/rules";

// 結果的符號與顏色：計算器（client）跟品項速查（server）共用，所以不放在 "use client" 檔裡
export const MARK: Record<Level, { sym: string; zh: string; ja: string; en: string; cls: string }> = {
  ok: { sym: "✓", zh: "免稅", ja: "免税", en: "Duty-free", cls: "text-(--accent)" },
  declare: { sym: "△", zh: "要申報", ja: "要申告", en: "Declare", cls: "text-(--text)" },
  over: { sym: "✕", zh: "超過限量", ja: "上限超過", en: "Over limit", cls: "text-(--warn)" },
  banned: { sym: "✕", zh: "不能帶", ja: "持込不可", en: "Banned", cls: "text-(--warn)" },
};

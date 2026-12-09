import type { Gate, Verdict } from "@/features/luggage-rules/lib/rules";

// 結論與關卡的符號、顏色：查詢器（client）跟全部一覽（server）共用，所以不放在 "use client" 檔裡
// ✓ 用唯一強調色、△／? 一般字色、✕ 才用 --warn（出事了的狀態）、— 是這關不管
export const VERDICT: Record<Verdict, { sym: string; zh: string; cls: string }> = {
  both: { sym: "✓", zh: "手提、託運都可以", cls: "text-(--accent)" },
  limit: { sym: "△", zh: "手提有限制，大的放託運", cls: "text-(--text)" },
  check: { sym: "✓", zh: "只能放託運", cls: "text-(--accent)" },
  carry: { sym: "✓", zh: "只能手提（隨身）", cls: "text-(--accent)" },
  declare: { sym: "△", zh: "要申報檢疫", cls: "text-(--text)" },
  no: { sym: "✕", zh: "不能帶", cls: "text-(--warn)" },
  unclear: { sym: "?", zh: "官方沒寫明", cls: "text-(--muted)" },
};

export const GATE: Record<Gate, { sym: string; zh: string; cls: string }> = {
  ok: { sym: "✓", zh: "可以", cls: "text-(--accent)" },
  limit: { sym: "△", zh: "有條件", cls: "text-(--text)" },
  no: { sym: "✕", zh: "不行", cls: "text-(--warn)" },
  declare: { sym: "△", zh: "要申報", cls: "text-(--text)" },
  unknown: { sym: "?", zh: "沒寫明", cls: "text-(--muted)" },
  na: { sym: "—", zh: "不受限", cls: "text-(--muted)" },
};

export const DIR_LABEL = {
  go: { zh: "去日本", sub: "台灣出發", entry: "入境日本" },
  back: { zh: "回台灣", sub: "日本出發", entry: "入境台灣" },
} as const;

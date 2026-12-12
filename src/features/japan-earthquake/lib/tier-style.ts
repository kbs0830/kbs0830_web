import type { QuakeTier } from "@/features/japan-earthquake/lib/guide";

// 震度三段的顏色：1–2 灰、3–4 主色、5 弱以上 --warn。清單的震度方塊（Server Component）跟地圖點開的詳細（client）共用同一份。
export const TIER_CHIP: Record<QuakeTier, string> = {
  light: "border border-(--border) text-(--muted)",
  felt: "bg-(--accent-lt) text-(--accent)",
  strong: "bg-(--warn-lt) text-(--warn)",
};

/** 地圖上震央圓的填色 */
export const TIER_FILL: Record<QuakeTier, string> = { light: "var(--muted)", felt: "var(--accent)", strong: "var(--warn)" };

import { dataFile, readJsonFile } from "@/shared/server/data-file";

// 首頁 3D 背景版本統計（決策表 B13，2026-11-25）：訪客實際拿到哪一版、WebGPU 版有沒有退回、為什麼退回。
// 每個工作階段只回報一次（HeroBackground），只存「分類 → 次數」，不存任何訪客資訊。檔案 data/hero-stats.json（不進 git）。

export const HERO_VARIANTS = ["lite", "static", "gl", "gpu"] as const;
export type HeroVariant = (typeof HERO_VARIANTS)[number];
export const VARIANT_NAMES: Record<HeroVariant, string> = {
  lite: "手機精簡版（Canvas 2D）",
  static: "手機靜態版（低階機，漸層＋月相）",
  gl: "桌機線條版（WebGL）",
  gpu: "桌機粒子版（WebGPU）",
};
/** 英文頁（2026-12-02）用 */
export const VARIANT_NAMES_EN: Record<HeroVariant, string> = {
  lite: "Phone lite version (Canvas 2D)",
  static: "Phone static version (low-end, gradient + moon)",
  gl: "Desktop line version (WebGL)",
  gpu: "Desktop particle version (WebGPU)",
};

interface HeroStats {
  since: string;
  variants: Partial<Record<HeroVariant, number>>;
  fallbacks: Record<string, number>; // WebGPU → WebGL 的原因：slow／init／no-webgpu-backend／other
  days?: Record<string, Record<string, number>>; // 台灣日期 → { lite, gl, gpu, "退回:slow"… }（報表用，留 120 天）
}

export const heroStatsFile = () => dataFile("HERO_STATS_FILE", "hero-stats.json");
export const readHeroStats = () => readJsonFile<HeroStats>(heroStatsFile());

/** 回報內容 → 要加的分類；看不懂的回 null（不記） */
export function parseHeroReport(body: unknown): { variant?: HeroVariant; fallback?: string } | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { variant?: unknown; fallback?: unknown };
  const variant = HERO_VARIANTS.find((v) => v === b.variant);
  let fallback: string | undefined;
  if (typeof b.fallback === "string") {
    const r = b.fallback.toLowerCase();
    fallback = r === "slow" ? "slow" : r.startsWith("init") ? "init" : r === "no-webgpu-backend" ? "no-webgpu-backend" : "other";
  }
  return variant || fallback ? { variant, fallback } : null;
}

export function addHeroReport(prev: HeroStats | null, report: { variant?: HeroVariant; fallback?: string }, today: string): HeroStats {
  const s: HeroStats = prev ?? { since: today, variants: {}, fallbacks: {} };
  if (report.variant) s.variants[report.variant] = (s.variants[report.variant] ?? 0) + 1;
  if (report.fallback) s.fallbacks[report.fallback] = (s.fallbacks[report.fallback] ?? 0) + 1;
  const day = ((s.days ??= {})[today] ??= {});
  if (report.variant) day[report.variant] = (day[report.variant] ?? 0) + 1;
  if (report.fallback) day[`退回:${report.fallback}`] = (day[`退回:${report.fallback}`] ?? 0) + 1;
  const dates = Object.keys(s.days).sort();
  for (const old of dates.slice(0, Math.max(0, dates.length - 120))) delete s.days[old];
  return s;
}

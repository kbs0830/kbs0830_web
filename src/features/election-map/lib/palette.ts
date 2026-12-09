import config from "../data/datasets.json";

// 政黨色與色階。顏色一律用 CSS color-mix 跟著主題的 --surface 混，不是混白色：
// 淺色模式淡色接近米色底，深色模式淡色接近深灰底，地圖不用做兩份、也不會在深色模式下一片刺眼的白。
// 這些是「資料色」（政黨、同意／不同意），不是強調色；介面本身（按鈕、選取）仍然只用 --accent。

// 政黨色、簡稱、備用色都在 datasets.json（election-analysis 的 config/datasets.json），新政黨補在那邊就好。
export const PARTY_COLOR: Record<string, string> = config.parties.color;
const FALLBACK = config.parties.fallbackColor;
const PARTY_SHORT: Record<string, string> = config.parties.short;

export const partyColor = (name: string, extra?: Record<string, string>): string => extra?.[name] ?? PARTY_COLOR[name] ?? FALLBACK;
export const partyShort = (name: string): string => PARTY_SHORT[name] ?? name;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const mix = (color: string, pct: number) => `color-mix(in srgb, ${color} ${Math.round(clamp01(pct / 100) * 100)}%, var(--surface))`;

/** 政黨色，領先第二名越多越深（領先 25 個百分點以上＝原色） */
export const shadeFill = (color: string, margin: number): string => mix(color, (0.45 + 0.55 * Math.min(margin / 25, 1)) * 100);
/** 單色色階：k 從 0 到 1，淡到深（用強調色） */
export const seqFill = (k: number): string => mix("var(--accent)", 8 + 92 * clamp01(k));
/** 同意率：50% 為中性，離 50% 越遠越深，到 80%／20% 為止 */
export const agreeFill = (pctAgree: number): string => mix(pctAgree >= 50 ? "var(--election-yes)" : "var(--election-no)", (0.25 + 0.75 * Math.min(Math.abs(pctAgree - 50) / 30, 1)) * 100);
/** 沒有資料的灰色 */
export const NO_DATA_FILL = "color-mix(in srgb, var(--muted) 16%, var(--surface))";

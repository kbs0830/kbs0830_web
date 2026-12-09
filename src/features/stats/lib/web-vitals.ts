import { dataFile, readJsonFile } from "@/shared/server/data-file";
import type { VitalsNav } from "@/features/stats/lib/vitals-nav";
export { NAV_METRICS } from "@/features/stats/lib/vitals-nav";

// 訪客實際的 Web Vitals（/api/web-vitals 收、/api/web-vitals GET 跟 /reports 讀）。2026-11-25 從 route 抽出來，p75 原本寫了兩份。
// 檔案：data/web-vitals.json＝頁面路徑 → 指標 → 最近的數值（每組最多 200 筆）

export type Vitals = Record<string, Record<string, number[]>>;

// key 的後綴：手機 "|m"（2026-11-27）、站內換頁 "|s"、從上一頁快取回來 "|b"（2026-12-01，新技術第五輪 A3，features/stats/lib/vitals-nav.ts）。
// 例："/radar"、"/radar|m"、"/radar|s"、"/radar|m|b"。沒後綴的＝桌機、第一次載入（舊資料都記在這種 key，2026-12-01 以前混著站內換頁跟 bfcache 的數字）；
// GET /api/web-vitals 會原樣列出這些 key
const NAV_SUFFIX: Record<VitalsNav, string> = { soft: "|s", bfcache: "|b" };
export const vitalsKey = (page: string, mobile: boolean, nav?: VitalsNav) => `${page}${mobile ? "|m" : ""}${nav ? NAV_SUFFIX[nav] : ""}`;

export const vitalsFile = () => dataFile("WEB_VITALS_FILE", "web-vitals.json");
export const readVitals = (): Vitals => readJsonFile<Vitals>(vitalsFile()) ?? {};

/** 第 75 百分位（Google 判斷 good／poor 用的就是 p75） */
export const p75 = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) * 0.75)];

// ── 是哪個元素造成的（2026-11-30，新技術第三輪；選擇器在 features/stats/components/WebVitals.tsx 從 metric.entries 組）
// CLS＝位移最大的那次是誰在動、INP＝點了哪個元素、LCP＝最大的內容是哪個元素；值是 CSS 選擇器（標籤＋id／前兩個 class，沒有文字內容）。
// 檔案：data/web-vitals-targets.json＝指標 → 最近的樣本，全站一起、每個指標最多 300 筆（樣本少，分頁存會太散）
export const ATTRIBUTED = ["CLS", "INP", "LCP"] as const;
export type AttributedMetric = (typeof ATTRIBUTED)[number];
export const isAttributed = (name: string): name is AttributedMetric => (ATTRIBUTED as readonly string[]).includes(name);
/** Google 的 good 門檻（超過就算「需要改善」） */
export const GOOD: Record<AttributedMetric, number> = { CLS: 0.1, INP: 200, LCP: 2500 };
/** [頁面, 數值, 選擇器, 手機 1／桌機 0] */
export type TargetSample = [page: string, value: number, target: string, mobile: 0 | 1];
export type VitalsTargets = Partial<Record<AttributedMetric, TargetSample[]>>;
export const KEEP_TARGETS = 300;

export const targetsFile = () => dataFile("WEB_VITALS_TARGETS_FILE", "web-vitals-targets.json");
export const readTargets = (): VitalsTargets => readJsonFile<VitalsTargets>(targetsFile()) ?? {};

export type TargetRow = { target: string; n: number; poor: number; p75: number; pages: string[] };
/** 每個指標：同一個元素的樣本合起來，依「超過 good 門檻的次數」、再依 p75 排，取前 n 個 */
export function topTargets(t: VitalsTargets, n = 5): { metric: AttributedMetric; total: number; rows: TargetRow[] }[] {
  return ATTRIBUTED.flatMap((metric) => {
    const samples = t[metric] ?? [];
    if (!samples.length) return [];
    const rows = [...Map.groupBy(samples, (s) => s[2])]
      .map(([target, list]) => ({
        target,
        n: list.length,
        poor: list.filter((s) => s[1] > GOOD[metric]).length,
        p75: p75(list.map((s) => s[1])),
        pages: [...new Set(list.map((s) => s[0]))].slice(0, 3),
      }))
      .toSorted((a, b) => b.poor - a.poor || b.p75 - a.p75)
      .slice(0, n);
    return [{ metric, total: samples.length, rows }];
  });
}

export type NavRow = { metric: string; p75: number; n: number; good: number | null; pages: string[] };
/** good 門檻（FCP 也有，給站內換頁／bfcache 的表用） */
const GOOD_ANY: Record<string, number> = { ...GOOD, FCP: 1800 };
/**
 * 站內換頁（nav "soft"）或 bfcache 回來（"bfcache"）的樣本：全站合起來算（每頁分開的話樣本太少）。mobile＝只看手機或只看桌機。
 * good＝在 good 門檻內的筆數；pages＝樣本最多的前 3 頁
 */
export function navSummary(v: Vitals, nav: VitalsNav, mobile: boolean): NavRow[] | null {
  const suffix = NAV_SUFFIX[nav];
  const rows = ["LCP", "INP", "CLS", "FCP"].flatMap((metric) => {
    const byPage = Object.entries(v)
      .filter(([k]) => k.endsWith(suffix) && k.includes("|m|") === mobile)
      .map(([k, m]) => [k.split("|")[0], m[metric] ?? []] as const)
      .filter(([, values]) => values.length);
    const all = byPage.flatMap(([, values]) => values);
    if (!all.length) return [];
    const limit = GOOD_ANY[metric];
    return [{
      metric,
      p75: p75(all),
      n: all.length,
      good: limit === undefined ? null : all.filter((x) => x <= limit).length,
      pages: byPage.toSorted((a, b) => b[1].length - a[1].length).slice(0, 3).map(([p]) => p),
    }];
  });
  return rows.length ? rows : null;
}

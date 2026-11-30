import { dataFile, readJsonFile } from "@/lib/data-file";

// 訪客實際的 Web Vitals（/api/web-vitals 收、/api/web-vitals GET 跟 /reports 讀）。2026-11-25 從 route 抽出來，p75 原本寫了兩份。
// 檔案：data/web-vitals.json＝頁面路徑 → 指標 → 最近的數值（每組最多 200 筆）

export type Vitals = Record<string, Record<string, number[]>>;

export const vitalsFile = () => dataFile("WEB_VITALS_FILE", "web-vitals.json");
export const readVitals = (): Vitals => readJsonFile<Vitals>(vitalsFile()) ?? {};

/** 第 75 百分位（Google 判斷 good／poor 用的就是 p75） */
export const p75 = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) * 0.75)];

// ── 是哪個元素造成的（2026-11-30，新技術第三輪；選擇器在 components/stats/WebVitals.tsx 從 metric.entries 組）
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

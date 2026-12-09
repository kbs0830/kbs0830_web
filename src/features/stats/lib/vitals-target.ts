// Web Vitals「是哪個元素造成的」的 CSS 選擇器（2026-11-30，新技術第三輪）：前端 WebVitals.tsx 組、/api/web-vitals 驗，兩邊用這一份。
// 格式：最多 5 層「標籤＋#id 或最多兩個 .class」用 > 串起來，名字只有英數字、_、-、括號（Tailwind 的 border-(--border)），最長 200 字。
// 選擇器會進站長報表跟報表信：不能有空白、: 或 /，不讓人把網址、句子塞進去（第一版收任何可見 ASCII，安全檢查指出後同日收緊）。
// 這支會跑進瀏覽器：不要 import server-only 的東西。測試在 vitals-target.browser.test.tsx（要真的 DOM）

/** id／class 只留這些字元：sm:flex、w-1/2、mt-0.5 這類有 : / . 的跳過 */
const SAFE_NAME = /^[\w()-]+$/;
const PART = String.raw`[a-z][a-z0-9-]*(?:#[\w()-]+|(?:\.[\w()-]+){0,2})`;
export const TARGET_PATTERN = new RegExp(String.raw`^${PART}(?:>${PART}){0,4}$`);
export const TARGET_MAX = 200;

export const isValidTarget = (t: unknown): t is string => typeof t === "string" && t.length <= TARGET_MAX && TARGET_PATTERN.test(t);

/** 從元素往上最多 5 層（到 body 為止），遇到 id 就停 */
export function selectorOf(node: Node | null | undefined): string | undefined {
  let el = node instanceof Element ? node : node?.parentElement;
  const parts: string[] = [];
  while (el && el.nodeName !== "HTML" && el.nodeName !== "BODY" && parts.length < 5) {
    const tag = el.nodeName.toLowerCase();
    if (!/^[a-z][a-z0-9-]*$/.test(tag)) break; // SVG 的 foreignObject 之類小寫後也合格；真的怪的就停在這
    if (el.id && SAFE_NAME.test(el.id)) {
      parts.unshift(`${tag}#${el.id}`);
      break;
    }
    const cls = [...el.classList].filter((c) => SAFE_NAME.test(c)).slice(0, 2).join(".");
    parts.unshift(cls ? `${tag}.${cls}` : tag);
    el = el.parentElement;
  }
  const s = parts.join(">");
  return isValidTarget(s) ? s : undefined;
}

type ShiftSource = { node?: Node | null };
type LayoutShift = PerformanceEntry & { value: number; sources?: ShiftSource[] };

/** metric.entries 是瀏覽器的原始紀錄：LCP 的 element、INP 的 target、CLS 這段位移裡最大那次的 sources[].node（第一個元素） */
export function targetOf(name: string, entries: PerformanceEntry[]): string | undefined {
  if (name === "LCP") return selectorOf((entries.at(-1) as LargestContentfulPaint | undefined)?.element);
  if (name === "INP") return selectorOf((entries[0] as PerformanceEventTiming | undefined)?.target);
  if (name === "CLS") {
    const biggest = (entries as LayoutShift[]).reduce<LayoutShift | undefined>((a, e) => (!a || e.value > a.value ? e : a), undefined);
    const source = biggest?.sources?.find((s) => s.node?.nodeType === Node.ELEMENT_NODE) ?? biggest?.sources?.[0];
    return selectorOf(source?.node);
  }
  return undefined;
}

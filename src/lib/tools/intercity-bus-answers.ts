import { durText, type RouteRow } from "./intercity-bus";

// 國道客運「結論句」（2026-12-03，parts/18.md §10.1-1）：結果區最上面那句白話答案，全部從資料用模板組，沒資料的欄位不硬寫。
// 純函式，單元測試在 intercity-bus-answers.test.ts。英文句子不能有漢字（e2e/i18n）：沒有英文名稱的業者改寫「route 1860」。

export interface RailLead {
  min: number;
}

/** 業者在句子裡的寫法：英文頁沒有英文名稱的業者不顯示中文，改寫路線號 */
export const opLabel = (r: RouteRow, en: boolean) => (en && r.opZh ? `route ${r.no}` : r.op);

/** 一家業者的彙總（圖與句子共用） */
export interface OpSummary {
  op: string;
  opZh: boolean;
  site: string | null;
  routes: RouteRow[];
  /** 最便宜的全票，沒票價 null */
  minFare: number | null;
  /** 最快（平日有班的）行車分鐘 */
  minMed: number;
  wd: number;
  su: number;
}

export function summarizeOps(routes: readonly RouteRow[]): OpSummary[] {
  const map = new Map<string, OpSummary>();
  for (const r of routes) {
    const cur = map.get(r.op);
    if (!cur) {
      map.set(r.op, { op: r.op, opZh: r.opZh, site: r.site, routes: [r], minFare: r.minFare, minMed: r.med, wd: r.wd, su: r.su });
      continue;
    }
    cur.routes.push(r);
    if (r.minFare !== null && (cur.minFare === null || r.minFare < cur.minFare)) cur.minFare = r.minFare;
    cur.minMed = Math.min(cur.minMed, r.med);
    cur.wd += r.wd;
    cur.su += r.su;
  }
  return [...map.values()];
}

export interface LeadFacts {
  cheapest: RouteRow | null;
  fastest: RouteRow | null;
}

export function leadFacts(routes: readonly RouteRow[]): LeadFacts {
  const run = routes.filter((r) => r.wd > 0);
  const fares = run.filter((r) => r.minFare !== null);
  const cheapest = fares.length ? fares.reduce((a, b) => (b.minFare! < a.minFare! || (b.minFare === a.minFare && b.wd > a.wd) ? b : a)) : null;
  const fastest = run.length ? run.reduce((a, b) => (b.med < a.med ? b : a)) : null;
  return { cheapest, fastest };
}

/** 「台中到高雄最便宜 180 元（○○客運），最快約 2 小時 30 分（○○）；高鐵最快約 …」 */
export function busAnswer(en: boolean, from: string, to: string, routes: readonly RouteRow[], rail?: RailLead | null): string {
  const { cheapest, fastest } = leadFacts(routes);
  if (!fastest) return en ? `No scheduled highway-coach departures from ${from} to ${to} in this data.` : `這份資料裡沒有 ${from} → ${to} 的國道客運表定班次。`;
  const parts: string[] = [];
  if (cheapest && cheapest === fastest) {
    parts.push(
      en
        ? `${from} to ${to}: ${opLabel(cheapest, en)} is both the cheapest (NT$${cheapest.minFare}) and the fastest, about ${durText(fastest.med, true)}`
        : `${from}到${to}，${opLabel(cheapest, en)}最便宜（${cheapest.minFare} 元）也最快，約 ${durText(fastest.med, false)}`,
    );
  } else if (cheapest) {
    parts.push(
      en
        ? `${from} to ${to}: cheapest NT$${cheapest.minFare} (${opLabel(cheapest, en)}), fastest about ${durText(fastest.med, true)} (${opLabel(fastest, en)})`
        : `${from}到${to}最便宜 ${cheapest.minFare} 元（${opLabel(cheapest, en)}），最快約 ${durText(fastest.med, false)}（${opLabel(fastest, en)}）`,
    );
  } else {
    parts.push(
      en
        ? `${from} to ${to}: fastest about ${durText(fastest.med, true)} (${opLabel(fastest, en)}); the data has no fares for these routes, check the operator`
        : `${from}到${to}最快約 ${durText(fastest.med, false)}（${opLabel(fastest, en)}）；資料裡沒有這些路線的票價，請查業者官網`,
    );
  }
  if (rail) {
    const d = rail.min - fastest.med;
    if (d === 0) parts.push(en ? "THSR takes about the same time" : "高鐵最快跟客運一樣久");
    else if (en) parts.push(`THSR is about ${durText(Math.abs(d), true)} ${d < 0 ? "faster" : "slower"} (fastest ${durText(rail.min, true)})`);
    else parts.push(`高鐵最快約 ${durText(rail.min, false)}，比客運最快${d < 0 ? "少" : "多"} ${durText(Math.abs(d), false)}`);
  }
  return parts.join(en ? "; " : "；") + (en ? "." : "。");
}

/** 沒有班次時，從出發城市能去哪些城市（下一步建議） */
export function reachableFrom(code: string, pairs: Record<string, { routes: { wd: number }[] }>, codes: readonly string[]): string[] {
  return codes.filter((c) => c !== code && pairs[`${code}>${c}`]?.routes.some((r) => r.wd > 0));
}

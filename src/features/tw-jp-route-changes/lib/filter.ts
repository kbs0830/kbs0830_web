import { countKinds, KIND_LABEL, mdOf, weekRange, type ChangeKind, type EventView } from "./kinds";

// 篩選、排序、白話結論、週長條圖的計算（純函式，client 與測試共用）

export type Filter = { tw: string | null; jp: string | null; kind: ChangeKind | null; week: string | null };
export const NO_FILTER: Filter = { tw: null, jp: null, kind: null, week: null };
export type SortKey = "date" | "size";

export function filterEvents(events: readonly EventView[], f: Filter): EventView[] {
  return events.filter((e) => (!f.tw || e.tw === f.tw) && (!f.jp || e.jp === f.jp) && (!f.kind || e.kind === f.kind) && (!f.week || e.week === f.week));
}

/** date：週由早到晚（desc＝晚到早）；size：變動班數（絕對值）由小到大（desc＝大到小）。同值時用週、機場穩定排序 */
export function sortEvents(events: readonly EventView[], key: SortKey, dir: "asc" | "desc"): EventView[] {
  const sign = dir === "asc" ? 1 : -1;
  const tie = (a: EventView, b: EventView) => a.week.localeCompare(b.week) || a.tw.localeCompare(b.tw) || a.jp.localeCompare(b.jp) || a.airline.localeCompare(b.airline);
  return events.toSorted((a, b) => (key === "date" ? sign * a.week.localeCompare(b.week) || tie(a, b) : sign * (Math.abs(a.delta) - Math.abs(b.delta)) || tie(a, b)));
}

/** 每一週往上（新開＋加班）、往下（停飛＋減班）各幾項，給長條圖用 */
export function weekBuckets(events: readonly EventView[], weeks: readonly string[]) {
  return weeks.map((week) => {
    const here = events.filter((e) => e.week === week);
    const c = countKinds(here);
    return { week, up: c.start + c.increase, down: c.stop + c.decrease, total: here.length };
  });
}

const route = (e: EventView) => `${e.airlineName.replace(/航空$/, "")} ${e.twName}⇄${e.jpName}`;
const names = (list: EventView[]) => {
  const shown = list.slice(0, 3).map(route).join("、");
  return list.length > 3 ? `${shown}…等` : shown;
};

/**
 * 第一屏的白話結論。
 * @param scope 「高雄」「全部台灣機場」
 * @param range 「12/14～3/27」
 */
export function summarize(events: readonly EventView[], scope: string, range: string): { headline: string; detail: string } {
  if (events.length === 0) return { headline: `${scope}：${range} 的表定班表裡，看不到新開、停飛或增減班。`, detail: "也可能是這個條件下資料還沒排到，往下看「資料範圍」。" };
  const c = countKinds(events);
  const of = (k: ChangeKind) => events.filter((e) => e.kind === k);
  const parts: string[] = [];
  parts.push(c.start ? `新開 ${c.start} 項（${names(of("start"))}）` : "沒有新開");
  parts.push(c.stop ? `停飛 ${c.stop} 項（${names(of("stop"))}）` : "沒有停飛");
  if (c.increase) parts.push(`加班 ${c.increase} 項`);
  if (c.decrease) parts.push(`減班 ${c.decrease} 項`);
  return { headline: `${scope}：${range} 的表定班表有 ${events.length} 項變化。`, detail: `${parts.join("、")}。` };
}

/** 長條圖按鈕的無障礙名稱：「12/28～1/3：往上 5 項、往下 3 項」 */
export const bucketLabel = (b: { week: string; up: number; down: number }) => `${weekRange(b.week)}：${b.up || b.down ? `增加 ${b.up} 項、減少 ${b.down} 項` : "沒有變化"}`;

export { KIND_LABEL, mdOf };

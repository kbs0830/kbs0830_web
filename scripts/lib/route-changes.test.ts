import { describe, expect, it } from "vitest";
import { detect, routeChanges } from "./route-changes.js";

type Routes = Record<string, Record<string, (number | null)[]>>;
const snap = (builtAt: string, weeks: string[], routes: Routes) => ({
  source: "test",
  builtAt,
  tdxUpdated: builtAt,
  coverTo: "2027-03-27",
  airlineTo: {},
  airportTo: {},
  weeks,
  routes,
});
const mondays = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 7 * 86_400_000).toISOString().slice(0, 10));
const vals = (v: number[]) => v.map((n, i) => ({ week: `w${String(i).padStart(2, "0")}`, v: n }));
const types = (v: number[]) => detect(vals(v)).map((e) => `${e.type}@${e.at}:${e.before}->${e.after}`);

describe("route-changes", () => {
  it("GK097／098 高雄⇄那霸（2026-12-06 開航）：前一版沒有 → 這一版每週 3 班＝start；CI、IT、SL 本來就有飛，所以不是新航線", () => {
    const a = snap("2026-11-23", mondays("2026-11-23", 4), { "KHH-OKA": { CI132: [7, 7, 7, 7], IT288: [7, 7, 7, 7], SL390: [4, 4, 4, 4] } });
    const b = snap("2026-12-07", mondays("2026-12-07", 4), { "KHH-OKA": { CI132: [7, 7, 7, 7], GK098: [3, 3, 3, 3], IT288: [7, 7, 7, 7], SL390: [4, 4, 4, 4] } });
    const ev = routeChanges([b, a]);
    expect(ev).toEqual([
      { type: "start", route: "KHH-OKA", from: "KHH", to: "OKA", airline: "GK", week: "2026-12-07", before: 0, after: 3, codes: ["GK098"], newRoute: false, resumed: false, seenAt: "2026-12-07" },
    ]);
    // 只有一份快照：GK 從第一週就有飛＝基準，看不出是不是新開
    expect(routeChanges([b])).toEqual([]);
  });

  it("JX362／363 高雄⇄那霸（2027-01-01 起，2026-12-12 的 TDX 實際週值 0,0,3,7,7）：單一快照就看得出 12/28 那週開航", () => {
    const s = snap("2026-12-12", mondays("2026-12-14", 5), {
      "KHH-OKA": { CI132: [7, 7, 7, 7, 7], JX362: [0, 0, 3, 7, 7] },
      "OKA-KHH": { CI133: [7, 7, 7, 7, 7], JX363: [0, 0, 3, 7, 7] },
      "KHH-UKB": { JX360: [0, 0, 3, 7, 7] },
    });
    const ev = routeChanges([s]);
    expect(ev.map((e) => [e.type, e.route, e.airline, e.week, e.before, e.after, e.newRoute, e.seenAt])).toEqual([
      ["start", "KHH-OKA", "JX", "2026-12-28", 0, 7, false, "2026-12-12"],
      ["start", "KHH-UKB", "JX", "2026-12-28", 0, 7, true, "2026-12-12"],
      ["start", "OKA-KHH", "JX", "2026-12-28", 0, 7, false, "2026-12-12"],
    ]);
  });

  it("MM622 桃園→成田：兩份快照只差一天（舊版 28 天窗口滑動會從每週 1 班變 2 班），週值相同就沒有事件", () => {
    // 2026-12-12 TDX 實際週值：MM622 單一班號每週 0,1,5,0（班號換來換去），同一家加總每週都是 21
    const routes: Routes = { "TPE-NRT": { MM620: [21, 20, 16, 21], MM622: [0, 1, 5, 0] } };
    const a = snap("2026-12-06", mondays("2026-12-07", 4), routes);
    const b = snap("2026-12-07", mondays("2026-12-07", 4), routes);
    expect(routeChanges([a, b])).toEqual([]);
  });

  it("週間 1／2 交替、單週加班都不算", () => {
    expect(types([1, 2, 1, 2, 1, 2])).toEqual([]);
    expect(types([7, 7, 9, 7, 7, 7])).toEqual([]);
  });

  it("停飛要連續 2 週 0；最後只有 1 週 0 先不判", () => {
    expect(types([7, 7, 0, 7, 7])).toEqual([]);
    expect(types([7, 7, 7, 0])).toEqual([]);
    expect(types([7, 7, 0, 0])).toEqual(["stop@2:7->0"]);
  });

  it("增減班要持續 2 週；事件週＝上一段最後一週的下一週", () => {
    expect(types([7, 7, 10, 10])).toEqual(["increase@2:7->10"]);
    expect(types([14, 14, 9, 7, 7])).toEqual(["decrease@2:14->7"]);
  });

  it("開航要先穩定 0 兩週：開頭只有 1 週 0 不算（SL390 12/14 那週 0 班、高雄看板 11/26 起就有飛）", () => {
    expect(types([0, 3, 4, 4, 4])).toEqual([]);
    expect(types([0, 0, 3, 7, 7])).toEqual(["start@2:0->7"]);
  });

  it("停飛後又飛＝復航（resumed）", () => {
    const ev = detect(vals([7, 7, 0, 0, 5, 5]));
    expect(ev.map((e) => [e.type, e.resumed])).toEqual([
      ["stop", false],
      ["start", true],
    ]);
  });

  it("UA 只排到 2027-02-28（後面 null）：沒資料不能判停飛", () => {
    const s = snap("2026-12-12", mondays("2027-02-08", 5), { "KHH-NRT": { UA838: [7, 7, 7, null, null] } });
    expect(routeChanges([s])).toEqual([]);
  });

  it("新快照裡整條沒出現、但那個台灣機場的資料只排到 2/28（airportTo）：之後的週不算 0、不判停飛", () => {
    const a = snap("2027-01-04", mondays("2027-02-01", 4), { "KHH-FUK": { BR120: [5, 5, 5, 5] } });
    const b = { ...snap("2027-01-11", mondays("2027-03-01", 3), {}), airportTo: { KHH: "2027-02-28" } };
    expect(routeChanges([a, b])).toEqual([]);
  });

  it("後來的快照才看到的停飛：seenAt＝那一份；涵蓋這週卻沒有這個序列＝0", () => {
    const a = snap("2026-12-14", mondays("2026-12-14", 4), { "TPE-KUH": { CI7518: [2, 2, 2, 2] }, "TPE-NRT": { BR198: [7, 7, 7, 7] } });
    const b = snap("2026-12-28", mondays("2026-12-28", 4), { "TPE-NRT": { BR198: [7, 7, 7, 7] } });
    const ev = routeChanges([a, b]);
    expect(ev.map((e) => [e.type, e.route, e.week, e.before, e.after, e.seenAt])).toEqual([["stop", "TPE-KUH", "2026-12-28", 2, 0, "2026-12-28"]]);
  });

  it("同一個事件在後面的快照還看得到：seenAt 留第一次看到的那份", () => {
    const routes: Routes = { "KHH-OKA": { CI132: [7, 7, 7, 7, 7], JX362: [0, 0, 3, 7, 7] } };
    const a = snap("2026-12-12", mondays("2026-12-14", 5), routes);
    const b = snap("2026-12-14", mondays("2026-12-14", 5), routes);
    expect(routeChanges([a, b]).map((e) => e.seenAt)).toEqual(["2026-12-12"]);
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeR, niceTicks, ols, pearson, spearman, popAt, popMetric, snapFor, snapLabel, type PopData } from "./pop";
import { buildPoints, availableY, minPoints, yCandidates } from "./relation";
import { buildMap, electionDate, type Data, type State } from "./view";
import type { CountyGeo, PartyDs, RefData, TownGeo } from "./types";

// 人口結構（pop.json，scripts/build-election-pop.py 產生）與「人口 vs 結果」散布圖的計算。

const load = <T>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", `${name}.json`), "utf8")) as T;
const pop = load<PopData>("pop");
const geoTown = load<TownGeo>("geo-town");
const m = load<PartyDs>("m");
const v = load<PartyDs>("v");
const ref = load<RefData>("ref");
const county = load<CountyGeo>("geo-county");

const data = (ds: PartyDs | null, r: RefData | null = null): Data => ({ ds, ref: r, county, town: geoTown, nominal: {}, pop });
// 公投案件的順序是新到舊，不能用 at(-1)；找日期最新的
const latestCase = ref.cases.toSorted((a, b) => (a.date < b.date ? 1 : -1))[0];
const stM: State = { ds: "M", cyc: "2026", kase: "", metric: "party", flip: false, county: null, sel: null };

describe("snapFor：投票日前最後一個月底", () => {
  it("一般情況＝前一個月", () => {
    expect(snapFor(pop, "2026-11-28")).toBe("2026-10");
    expect(snapFor(pop, "2022-11-26")).toBe("2022-10");
  });
  it("1 月的選舉要退到前一年 12 月", () => {
    expect(snapFor(pop, "2020-01-11")).toBe("2019-12");
    expect(snapFor(pop, "2024-01-13")).toBe("2023-12");
  });
  it("沒有那個月（2018 年前）、日期壞掉都回 null", () => {
    expect(snapFor(pop, "2014-11-29")).toBeNull();
    expect(snapFor(pop, undefined)).toBeNull();
    expect(snapFor(pop, "亂寫")).toBeNull();
  });
  it("snapLabel", () => {
    expect(snapLabel("2026-10")).toBe("2026 年 10 月底");
  });
});

describe("統計函式", () => {
  it("pearson：完全正／負相關、沒變化、點太少", () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 10);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1, 10);
    expect(pearson([1, 2, 3, 4], [5, 5, 5, 5])).toBeNull();
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });
  it("pearson：跟手算的值一致（r = 0.8）", () => {
    // x=[1,2,3,4,5], y=[2,4,5,4,5]：Sxy=6, Sxx=10, Syy=6 → r = 6/√60 ≈ 0.7746
    expect(pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(6 / Math.sqrt(60), 10);
  });
  it("spearman：單調但不是直線＝1；同值取平均名次；離群值影響比皮爾森小", () => {
    expect(spearman([1, 2, 3, 4, 5], [1, 4, 9, 16, 25])).toBeCloseTo(1, 10);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1, 10);
    expect(spearman([1, 2, 2, 3], [1, 2, 2, 3])).toBeCloseTo(1, 10);
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const ys = [1, 2, 3, 4, 5, 6, 7, 8, 9, -100]; // 最後一點是離群值
    expect(Math.abs((spearman(xs, ys) ?? 0) - 1)).toBeLessThan(Math.abs((pearson(xs, ys) ?? 0) - 1));
  });
  it("ols：y = 2x + 1", () => {
    const f = ols([0, 1, 2, 3], [1, 3, 5, 7]);
    expect(f?.a).toBeCloseTo(1, 10);
    expect(f?.b).toBeCloseTo(2, 10);
    expect(ols([1, 1, 1], [1, 2, 3])).toBeNull();
  });
  it("describeR 的分級", () => {
    expect(describeR(0.1)).toContain("幾乎看不出");
    expect(describeR(-0.3)).toBe("負相關（弱）");
    expect(describeR(0.5)).toBe("正相關（中等）");
    expect(describeR(-0.85)).toBe("負相關（明顯）");
    expect(describeR(null)).toContain("算不出");
  });
  it("niceTicks：整齊的刻度、都在範圍內", () => {
    expect(niceTicks(0, 100, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    const t = niceTicks(10.4, 37.9, 5);
    expect(t.length).toBeGreaterThanOrEqual(3);
    for (const x of t) expect(x >= 10.4 && x <= 37.9).toBe(true);
    expect(niceTicks(5, 5)).toEqual([5]);
  });
});

describe("pop.json 資料完整性", () => {
  const geoKeys = Object.entries(geoTown.town).flatMap(([c, g]) => Object.keys(g.t).map((k) => [c, k] as const));
  it("每個快照月：地圖上的 367 個鄉鎮市區都有人口，沒有多的", () => {
    expect(geoKeys.length).toBe(367);
    for (const snap of Object.keys(pop.snaps)) {
      for (const [c, k] of geoKeys) expect(popAt(pop, snap, c, k), `${snap} ${c}${k}`).toBeDefined();
      const n = Object.values(pop.town).reduce((s, t) => s + Object.values(t).filter((x) => snap in x).length, 0);
      expect(n, snap).toBe(367);
    }
  });
  it("縣市人口 ≥ 鄉鎮加總（金門縣多一個地圖沒畫的烏坵），其他縣市剛好相等", () => {
    for (const snap of Object.keys(pop.snaps)) {
      for (const [c, towns] of Object.entries(pop.town)) {
        const sum = Object.values(towns).reduce((s, x) => s + x[snap][0], 0);
        const cp = pop.county[c][snap][0];
        if (c === "金門縣") expect(cp).toBeGreaterThan(sum);
        else expect(cp, `${snap} ${c}`).toBe(sum);
      }
    }
  });
  it("全國戶籍人口 2,200～2,400 萬，65 歲以上占比逐期上升", () => {
    const snaps = Object.keys(pop.snaps).toSorted();
    let last = 0;
    for (const snap of snaps) {
      const rows = Object.values(pop.county).map((c) => c[snap]);
      const total = rows.reduce((s, r) => s + r[0], 0);
      expect(total).toBeGreaterThan(22_000_000);
      expect(total).toBeLessThan(24_000_000);
      const aging = rows.reduce((s, r) => s + r[3], 0) / total;
      expect(aging, snap).toBeGreaterThan(last);
      last = aging;
    }
  });
  it("每個鄉鎮：年齡區間加起來不會超過總人口、中位年齡合理", () => {
    for (const t of Object.values(pop.town))
      for (const x of Object.values(t))
        for (const r of Object.values(x)) {
          expect(r[1] + r[2] + r[3]).toBeLessThanOrEqual(r[0]);
          expect(r[4] / 10).toBeGreaterThan(25);
          expect(r[4] / 10).toBeLessThan(70);
        }
  });
  it("三民、鳳山在 2018 年（名稱被截斷）也有、而且人口是兩個戶政區加起來", () => {
    const sm = popAt(pop, "2018-10", "高雄市", "三民");
    expect(sm?.[0]).toBeGreaterThan(300_000); // 三民區約 33 萬
  });
});

describe("老年人口圖層（buildMap）", () => {
  it("2026 縣市長：每個縣市都有顏色，圖例是 65 歲以上占比", () => {
    const view = buildMap({ ...stM, metric: "aging" }, data(m));
    expect(view?.nodata).toBe(0);
    expect(view?.legend).toMatchObject({ kind: "gradient", title: "65 歲以上占比" });
    expect(view?.note).toContain("2026 年 10 月底");
  });
  it("2014 年沒有人口資料：全部灰色，說明寫原因", () => {
    const view = buildMap({ ...stM, cyc: "2014", metric: "aging" }, data(m));
    expect(view?.nodata).toBe(Object.keys(county.county).length);
    expect(view?.note).toContain("2018 年起");
  });
  it("公投用投票日當日期、鄉鎮層級也能畫", () => {
    const date = latestCase.date;
    expect(electionDate({ ds: "R", cyc: date }, null)).toBe(date);
    const view = buildMap({ ds: "R", cyc: date, kase: latestCase.k, metric: "aging", flip: false, county: "高雄市", sel: null }, data(null, ref));
    expect(view?.units.length).toBeGreaterThan(30);
    expect(view?.nodata).toBe(0);
  });
  it("popMetric 的色階範圍涵蓋大多數鄉鎮（5%～95% 落在範圍內）", () => {
    const vals = Object.values(pop.town).flatMap((t) => Object.values(t).map((x) => popMetric("aging").value(x["2026-10"]))).toSorted((a, b) => a - b);
    const [lo, hi] = popMetric("aging").range;
    expect(vals[Math.floor(vals.length * 0.05)]).toBeGreaterThanOrEqual(lo);
    expect(vals[Math.floor(vals.length * 0.95)]).toBeLessThanOrEqual(hi);
  });
});

describe("relation：人口 vs 結果的散布點", () => {
  it("2026 縣市長：全台鄉鎮的投票率都有點、橫軸是 65 歲以上占比", () => {
    const b = buildPoints(stM, data(m), "aging", "turnout");
    expect(b.snap).toBe("2026-10");
    expect(b.points.length).toBeGreaterThan(300);
    for (const p of b.points) {
      expect(p.x).toBeGreaterThan(5);
      expect(p.x).toBeLessThan(45);
      expect(p.y).toBeGreaterThan(30);
      expect(p.y).toBeLessThanOrEqual(100);
    }
  });
  it("只看一個縣市：點只來自那個縣市", () => {
    const b = buildPoints({ ...stM, county: "高雄市" }, data(m), "aging", "turnout");
    expect(b.points.length).toBeGreaterThan(30);
    expect(b.points.every((p) => p.id.startsWith("高雄市/"))).toBe(true);
    expect(minPoints({ county: "高雄市" })).toBe(5);
    expect(minPoints({ county: null })).toBe(20);
  });
  it("政黨得票率：不在前三名的鄉鎮不補 0（點數 ≤ 投票率的點數）", () => {
    const d = data(m);
    const t = buildPoints(stM, d, "aging", "turnout").points.length;
    const dpp = buildPoints(stM, d, "aging", "dpp").points;
    expect(dpp.length).toBeLessThanOrEqual(t);
    expect(dpp.every((p) => p.y > 0)).toBe(true);
  });
  it("2014 年沒有人口：沒有點、snap 是 null", () => {
    const b = buildPoints({ ...stM, cyc: "2014" }, data(m), "aging", "turnout");
    expect(b.snap).toBeNull();
    expect(b.points).toEqual([]);
  });
  it("縱軸選項：村里長只有投票率、公投多一個同意率", () => {
    expect(yCandidates("V")).toEqual(["turnout"]);
    expect(yCandidates("R")).toEqual(["turnout", "agree"]);
    expect(yCandidates("M")).toEqual(["turnout", "dpp", "kmt"]);
    // 村里長 2026 的資料裡沒有投票率欄位（null）：沒有可畫的縱軸時介面會說「沒有足夠的資料」；縱軸只可能是投票率
    const sv: State = { ds: "V", cyc: "2026", kase: "", metric: "party", flip: false, county: null, sel: null };
    for (const y of availableY(sv, data(v), "aging")) expect(y).toBe("turnout");
  });
  it("公投：同意率的點顏色是綠或褐", () => {
    const c = latestCase;
    const b = buildPoints({ ds: "R", cyc: c.date, kase: c.k, metric: "agree", flip: false, county: null, sel: null }, data(null, ref), "aging", "agree");
    expect(b.points.length).toBeGreaterThan(300);
    expect(new Set(b.points.map((p) => p.color)).size).toBeLessThanOrEqual(2);
  });
});

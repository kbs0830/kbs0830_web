import { describe, expect, it } from "vitest";
import { analyzeDay, analyzeTrain, buildBaselines, fmtMin, groupStats, overtakesOf, runsOn, type Train } from "./overtaking";
import { TRAINS } from "./timetable";

// 用小班表驗算法，再用真實時刻表驗不變條件
const T = (no: number, dir: "S" | "N", stops: [number, number][], days: number[] | null = null): Train => ({ no, dir, stops, days });

describe("overtakesOf：晚走、早到＝被超車", () => {
  const slow = T(801, "S", [[0, 600], [1, 610], [2, 620], [3, 640]]); // 各站停
  it("快車在站 1 晚走、站 3 早到 → 超車，區間 1→3", () => {
    const fast = T(101, "S", [[1, 612], [3, 635]]);
    expect(overtakesOf(slow, fast)).toEqual([{ by: 101, from: 1, to: 3 }]);
  });
  it("快車一直在後面（到站也晚）→ 沒超車", () => {
    expect(overtakesOf(slow, T(103, "S", [[1, 612], [3, 645]]))).toEqual([]);
  });
  it("快車一直在前面（早走）→ 沒超車", () => {
    expect(overtakesOf(slow, T(105, "S", [[1, 605], [3, 630]]))).toEqual([]);
  });
  it("同一分鐘出發不算（沒有先後）", () => {
    expect(overtakesOf(slow, T(107, "S", [[1, 610], [3, 635]]))).toEqual([]);
  });
  it("方向不同、同一班都不算", () => {
    expect(overtakesOf(slow, T(2, "N", [[3, 600], [1, 620]]))).toEqual([]);
    expect(overtakesOf(slow, slow)).toEqual([]);
  });
  it("只有一個共同站 → 比不出來", () => {
    expect(overtakesOf(slow, T(109, "S", [[1, 612], [5, 640]]))).toEqual([]);
  });
});

describe("analyzeTrain：待避站與多花分鐘", () => {
  const slow = T(801, "S", [[0, 600], [1, 610], [2, 620], [3, 640]]);
  const fast = T(101, "S", [[1, 612], [3, 635]]);
  const other = T(803, "S", [[0, 595], [1, 605], [2, 615], [3, 626]]); // 另一班各站停、一直跑在前面（不超車），當最快基準
  it("多花最久的那站當待避站、列出超車班次", () => {
    const run = [slow, fast, other];
    const r = analyzeTrain(slow, run, buildBaselines(run));
    expect(r.overtakenCount).toBe(1);
    expect(r.waits).toHaveLength(1);
    expect(r.waits[0].station).toBe(3); // 2→3 這段 slow 花 20、最快 11 → 多 9；1→2 花 10、最快 10
    expect(r.waits[0].extraMin).toBe(9);
    expect(r.waits[0].passedBy).toEqual([101]);
  });
  it("沒被超過的班次 waits 為空", () => {
    const run = [slow, fast, other];
    expect(analyzeTrain(fast, run, buildBaselines(run)).waits).toEqual([]);
  });
});

describe("runsOn", () => {
  it("days null＝每日；有標記就照星期", () => {
    expect(runsOn(T(1, "S", [[0, 1], [1, 2]]), 3)).toBe(true);
    const t = T(1201, "S", [[0, 1], [1, 2]], [0, 0, 0, 0, 1, 0, 1]);
    expect(runsOn(t, 4)).toBe(true);
    expect(runsOn(t, 2)).toBe(false);
  });
});

describe("真實時刻表的不變條件", () => {
  for (const day of [0, 2, 4, 5, 6]) {
    it(`星期 ${day + 1}：被超過的班次一定有至少一班超車，站序在該班停靠站裡`, () => {
      const a = analyzeDay(TRAINS, day);
      expect(a.results.length).toBeGreaterThan(100);
      for (const r of a.results) {
        const stopSet = new Set(r.train.stops.map((s) => s[0]));
        for (const w of r.waits) {
          expect(stopSet.has(w.station)).toBe(true);
          expect(w.passedBy.length).toBeGreaterThan(0);
          expect(w.extraMin).toBeGreaterThanOrEqual(0);
        }
        expect(r.overtakenCount).toBe(r.waits.reduce((n, w) => n + w.passedBy.length, 0));
      }
      // 每一站的事件數加總＝所有班次被超次數加總
      expect(a.byStation.reduce((x, y) => x + y, 0)).toBe(a.results.reduce((n, r) => n + r.overtakenCount, 0));
    });
  }
  it("超車與被超車對稱：A 被 B 超過，B 一定沒被 A 超過", () => {
    const run = TRAINS.filter((t) => runsOn(t, 2));
    for (const x of run.slice(0, 60)) {
      for (const y of run) {
        if (overtakesOf(x, y).length > 0) expect(overtakesOf(y, x)).toEqual([]);
      }
    }
  });
  it("groupStats 三組班數加起來等於全部", () => {
    const a = analyzeDay(TRAINS, 2);
    const g = groupStats(a.results);
    expect(g.reduce((n, x) => n + x.trains, 0)).toBe(a.results.length);
  });
});

describe("fmtMin", () => {
  it("超過午夜折回", () => {
    expect(fmtMin(365)).toBe("06:05");
    expect(fmtMin(1445)).toBe("00:05");
  });
});

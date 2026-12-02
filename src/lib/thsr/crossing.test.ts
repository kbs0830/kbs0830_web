import { describe, expect, it } from "vitest";
import { buildChainage, crossingsFor, oppositeCrossings, positionAt, timeAtPosition } from "./crossing";
import { runsOn, type Train } from "./overtaking";
import { TRAINS } from "./timetable";

const T = (no: number, dir: "S" | "N", stops: [number, number][]): Train => ({ no, dir, stops, days: null });
const CH = [0, 10, 20, 30]; // 手算用：每站相隔 10

describe("positionAt / timeAtPosition", () => {
  const x = T(1, "S", [[0, 0], [2, 20]]);
  it("兩站之間線性插值，範圍外 undefined", () => {
    expect(positionAt(x, 10, CH)).toBe(10);
    expect(positionAt(x, 5, CH)).toBe(5);
    expect(positionAt(x, -1, CH)).toBeUndefined();
    expect(positionAt(x, 21, CH)).toBeUndefined();
  });
  it("反查時間", () => {
    expect(timeAtPosition(x, 10, CH)).toBe(10);
    expect(timeAtPosition(x, 25, CH)).toBeUndefined();
  });
});

describe("oppositeCrossings（手算）", () => {
  const x = T(1, "S", [[0, 0], [2, 20]]); // x(t)=t
  it("同時對開：t=10、位置 10（剛好是站 1）", () => {
    const y = T(2, "N", [[2, 0], [0, 20]]); // y(t)=20-t
    expect(oppositeCrossings(x, y, CH)).toEqual({ time: 10, pos: 10 });
  });
  it("y 晚 5 分出發：t=12.5、位置 12.5", () => {
    const y = T(4, "N", [[2, 5], [0, 25]]); // y(t)=25-t
    expect(oppositeCrossings(x, y, CH)).toEqual({ time: 12.5, pos: 12.5 });
  });
  it("時間沒重疊就沒有交會", () => {
    expect(oppositeCrossings(x, T(6, "N", [[2, 30], [0, 50]]), CH)).toBeUndefined();
  });
  it("同方向不算交會", () => {
    expect(oppositeCrossings(x, T(3, "S", [[0, 1], [2, 21]]), CH)).toBeUndefined();
  });
});

describe("crossingsFor", () => {
  it("手算：在站 1 交會、在站 1 與 2 之間交會", () => {
    const x = T(1, "S", [[0, 0], [2, 20]]);
    const ev = crossingsFor(x, [x, T(2, "N", [[2, 0], [0, 20]]), T(4, "N", [[2, 5], [0, 25]])], CH);
    expect(ev.map((e) => [e.kind, e.other.no, e.time, e.station, e.between])).toEqual([
      ["cross", 2, 10, 1, undefined],
      ["cross", 4, 12.5, undefined, [1, 2]],
    ]);
  });
  it("同方向：被晚出發早到的快車超過 → passedBy；對方視角是 passes", () => {
    const slow = T(801, "S", [[0, 0], [1, 10], [2, 20], [3, 40]]);
    const fast = T(101, "S", [[1, 12], [3, 35]]);
    const e1 = crossingsFor(slow, [slow, fast], CH).filter((e) => e.kind === "passedBy");
    expect(e1).toHaveLength(1);
    expect(e1[0].other.no).toBe(101);
    const e2 = crossingsFor(fast, [slow, fast], CH).filter((e) => e.kind === "passes");
    expect(e2).toHaveLength(1);
    expect(e2[0].other.no).toBe(801);
  });
});

describe("真實時刻表", () => {
  const ch = buildChainage(TRAINS);
  it("距離替身：單調遞增、12 站", () => {
    expect(ch).toHaveLength(12);
    for (let i = 1; i < ch.length; i++) expect(ch[i]).toBeGreaterThan(ch[i - 1]);
  });
  it("全程班次一定會跟很多對向列車交會、事件依時間排序、時間落在行駛區間內", () => {
    const running = TRAINS.filter((t) => runsOn(t, 2));
    const x = running.find((t) => t.no === 803)!;
    const ev = crossingsFor(x, running, ch);
    expect(ev.filter((e) => e.kind === "cross").length).toBeGreaterThan(10);
    for (let i = 1; i < ev.length; i++) expect(ev[i].time).toBeGreaterThanOrEqual(ev[i - 1].time);
    for (const e of ev.filter((e) => e.kind === "cross")) {
      expect(e.time).toBeGreaterThanOrEqual(x.stops[0][1]);
      expect(e.time).toBeLessThanOrEqual(x.stops[x.stops.length - 1][1]);
      expect(e.other.dir).toBe("N");
    }
  });
  it("交會對稱：x 與 y 交會 ⇒ y 與 x 也交會，時間一樣", () => {
    const running = TRAINS.filter((t) => runsOn(t, 2));
    const x = running.find((t) => t.no === 803)!;
    for (const e of crossingsFor(x, running, ch).filter((e) => e.kind === "cross").slice(0, 5)) {
      const back = crossingsFor(e.other, running, ch).find((b) => b.kind === "cross" && b.other.no === 803);
      expect(back?.time).toBeCloseTo(e.time, 6);
    }
  });
});

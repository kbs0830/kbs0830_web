import { describe, expect, it } from "vitest";
import type { Flight } from "@/features/airports/lib/airport-board";
import { todayPunctuality } from "@/features/airports/lib/khh-punctuality";

const f = (code: string, sched: string, o: Partial<Flight> = {}): Flight => ({
  code, codeshares: [], airline: "", place: "福岡", placeCode: "FUK", dir: "dep", intl: true, sched, changed: null, status: "", kind: "scheduled", gate: null, aircraft: null, note: null, ...o,
});

describe("todayPunctuality", () => {
  const board = [
    f("A1", "08:00", { kind: "done" }), // 準點
    f("A2", "08:10", { kind: "done", changed: "08:25" }), // 剛好 15 分：算準點
    f("A3", "08:20", { kind: "done", changed: "08:41" }), // 21 分：延誤
    f("A4", "08:30", { kind: "done", changed: "09:20" }), // 50 分：延誤
    f("A5", "08:40", { kind: "done", changed: "08:35" }), // 提早：準點
    f("A6", "12:00", { kind: "delayed", changed: "13:10" }), // 還沒飛、預告延誤 70 分
    f("A7", "12:10", { kind: "delayed" }), // 標延誤但沒給時間
    f("A8", "12:20"), // 還沒飛、沒事：不算
    f("A9", "09:00", { kind: "cancelled" }),
    f("B1", "08:00", { dir: "arr", kind: "done" }), // 別的方向
  ];
  const r = todayPunctuality(board, "dep");
  it("分母只有已飛走的班次，15 分鐘內算準點", () => {
    expect(r).toMatchObject({ total: 9, completed: 5, onTime: 3, late: 2, cancelled: 1, pendingLate: 2, avgLate: 36, maxLate: 50 });
  });
  it("班次太少不給百分比", () => {
    expect(r.onTimePct).toBe(60);
    expect(todayPunctuality(board.slice(0, 3), "dep").onTimePct).toBeNull();
  });
  it("延誤清單：晚最多的在前，取消另列", () => {
    expect(r.problems.map((p) => p.flight.code)).toEqual(["A6", "A4", "A3", "A7"]);
    expect(r.problems.find((p) => p.flight.code === "A7")?.minutes).toBeNull();
    expect(r.cancelledFlights.map((x) => x.code)).toEqual(["A9"]);
  });
  it("沒有班次也不會壞", () => {
    expect(todayPunctuality([], "arr")).toMatchObject({ total: 0, completed: 0, avgLate: null, onTimePct: null, problems: [] });
  });
});

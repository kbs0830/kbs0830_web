import { describe, expect, it } from "vitest";
import type { Flight } from "@/features/airports/lib/airport-board";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { daySummary, hourly, nextHour, routeStats } from "@/features/airports/lib/khh-flights";

const f = (code: string, sched: string, o: Partial<Flight> = {}): Flight => ({
  code,
  codeshares: [],
  airline: "",
  place: "福岡",
  placeCode: "FUK",
  dir: "dep",
  intl: true,
  sched,
  changed: null,
  status: "",
  kind: "scheduled",
  gate: null,
  aircraft: null,
  note: null,
  ...o,
});

describe("nextHour", () => {
  const board = [
    f("A1", "09:00", { kind: "done" }), // 飛走了
    f("A2", "09:40", { kind: "delayed", changed: "10:20" }), // 延誤到一小時內
    f("A3", "09:10", { kind: "delayed", changed: "09:20" }), // 表定、預計都過了 30 分鐘以上，但還在延誤中：要列
    f("A4", "10:30"),
    f("A5", "10:50", { kind: "cancelled" }), // 取消也要看得到
    f("A6", "11:30"), // 超過一小時
    f("A7", "10:10", { dir: "arr" }), // 別的方向
    f("A8", "09:00", { kind: "cancelled" }), // 一個小時前取消的：不再列
  ];

  it("一小時內＋延誤中＋剛取消，依表定排序", () => {
    const r = nextHour(board, "10:00", "dep");
    expect(r.mode).toBe("hour");
    expect(r.flights.map((x) => x.code)).toEqual(["A3", "A2", "A4", "A5"]);
  });

  it("延誤到一小時之後的不算在這一小時", () => {
    const r = nextHour([f("B1", "10:10", { kind: "delayed", changed: "11:40" }), f("B2", "12:00")], "10:00", "dep");
    expect(r.mode).toBe("later");
    expect(r.flights.map((x) => x.code)).toEqual(["B1", "B2"]);
  });

  it("一小時內沒有 → 列之後最近的幾班；全部結束 → none", () => {
    expect(nextHour([f("C1", "15:00"), f("C2", "13:00"), f("C3", "16:00")], "10:00", "dep", { later: 2 })).toEqual({
      mode: "later",
      flights: [expect.objectContaining({ code: "C2" }), expect.objectContaining({ code: "C1" })],
    });
    expect(nextHour([f("D1", "08:00", { kind: "done" })], "23:30", "dep")).toEqual({ mode: "none", flights: [] });
    expect(nextHour([], "10:00", "arr").mode).toBe("none");
  });
});

describe("daySummary／hourly", () => {
  const board = [
    f("E1", "07:05"),
    f("E2", "06:50", { kind: "delayed", changed: "07:30" }),
    f("E3", "22:10", { intl: false, kind: "cancelled" }),
    f("E4", "07:40", { dir: "arr" }),
    f("E5", "--:--"),
  ];

  it("班數、延誤、取消、第一班與最後一班出發", () => {
    const s = daySummary(board);
    expect(s).toMatchObject({ dep: 4, arr: 1, intl: 4, dom: 1, delayed: 1, cancelled: 1 });
    expect(s.firstDep?.code).toBe("E2");
    expect(s.lastDep?.code).toBe("E3");
  });

  it("每小時依表定時間分，沒有時間的不算", () => {
    const h = hourly(board);
    expect(h).toHaveLength(24);
    expect(h[6]).toEqual({ hour: 6, dep: 1, arr: 0 });
    expect(h[7]).toEqual({ hour: 7, dep: 1, arr: 1 });
    expect(h[22].dep).toBe(1);
    expect(h.reduce((n, r) => n + r.dep + r.arr, 0)).toBe(4);
  });
});

describe("routeStats", () => {
  const NOW = Date.parse("2026-12-01T04:00:00Z"); // 台灣 12/1 12:00
  const e = (code: string, place: string, dir: Flight["dir"] = "dep") => ({ code, dir, place, sched: "10:00", changed: null, kind: "done" as const });
  const store: DelayStore = {
    since: "2026-11-20",
    days: {
      "2026-11-20": { x: e("Z1", "沖繩") }, // 超過 7 天，不算
      "2026-11-29": { a: e("B1", "福岡"), b: e("B2", "福岡"), c: e("U1", "金門"), d: e("Q1", "首爾/仁川", "arr") },
      "2026-11-30": { a: e("B1", "福岡"), c: e("U1", "金門") },
      "2026-12-01": { a: e("B1", "福岡"), b: e("B2", "福岡"), c: e("B3", "福岡") }, // 今天還沒過完，不算
    },
  };

  it("近 7 天過完的日子平均每天出發幾班，抵達不算；國內／國際用今天的看板補", () => {
    const r = routeStats(store, [f("U1", "08:00", { place: "金門", intl: false })], NOW);
    expect(r.basis).toEqual({ kind: "days", days: 2 });
    expect(r.rows).toEqual([
      { place: "福岡", perDay: 1.5, intl: null },
      { place: "金門", perDay: 1, intl: false },
    ]);
    expect(r.places).toBe(2);
  });

  it("記錄器沒資料 → 用今天的看板", () => {
    const r = routeStats(null, [f("B1", "08:00"), f("B2", "09:00"), f("Q1", "09:00", { dir: "arr", place: "首爾/仁川" })], NOW);
    expect(r.basis).toEqual({ kind: "today" });
    expect(r.rows).toEqual([{ place: "福岡", perDay: 2, intl: true }]);
  });
});

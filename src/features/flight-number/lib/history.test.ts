import { describe, expect, it } from "vitest";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { boardKeys, flightHistory } from "./history";

type E = DelayStore["days"][string][string];
const e = (o: Partial<E> & { code: string; sched: string }): E => ({ dir: "dep", place: "福岡", changed: null, kind: "done", ...o });
const day = (...es: E[]) => Object.fromEntries(es.map((x) => [`${x.code}|${x.dir}|${x.sched}`, x]));

const store: DelayStore = {
  since: "2026-12-01",
  days: {
    "2026-12-01": day(e({ code: "CI110", sched: "07:00" })), // 準點
    "2026-12-02": day(e({ code: "CI110", sched: "07:00", changed: "07:40", kind: "done" })), // 晚 40
    "2026-12-03": day(e({ code: "BR101", sched: "09:00" })), // 有記錄但沒有這班
    // 12-04 完全沒有記錄
    "2026-12-05": day(e({ code: "CI110", sched: "07:00", kind: "cancelled" })),
    "2026-12-06": day(e({ code: "ci110", sched: "07:00", changed: "07:10" })), // 晚 10 分＝準點（大小寫不同也算同一班）
    "2026-12-07": day(e({ code: "CI110", sched: "07:00", kind: "scheduled" })), // 今天還沒結束
  },
};
const keys = new Set(["CI110"]);

describe("flightHistory", () => {
  const h = flightHistory(store, keys, "2026-12-07")!;
  it("統計出現天數、準點、延誤、取消（今天還沒結束的不列進去）", () => {
    expect(h.daysSeen).toBe(5);
    expect(h.recordedDays).toBe(6);
    expect(h.onTime).toBe(2);
    expect(h.late).toBe(1);
    expect(h.cancelled).toBe(1);
    expect(h.finished).toBe(4);
    expect(h.avgLate).toBe(40);
  });
  it("已結束少於 5 班不給準點率", () => {
    expect(h.onTimePct).toBeNull();
  });
  it("每一天一格：準點、延誤、沒出現、沒記錄、取消、今天還沒結束", () => {
    expect(h.cells.map((c) => c.state)).toEqual(["ontime", "late", "none", "unrecorded", "cancelled", "ontime", "seen"]);
    expect(h.cells[1].late).toBe(40);
  });
  it("區間從記錄開始日算起（不往記錄之前補空格），最多 28 天", () => {
    expect(h.from).toBe("2026-12-01");
    expect(h.to).toBe("2026-12-07");
    const long = flightHistory({ since: "2026-01-01", days: { "2026-12-07": day(e({ code: "CI110", sched: "07:00" })) } }, keys, "2026-12-07")!;
    expect(long.cells).toHaveLength(28);
    expect(long.cells.at(-1)!.state).toBe("ontime");
  });
  it("看到過的星期（12/1 週二、12/2 週三、12/5 週六、12/6 週日、12/7 週一）", () => {
    expect(h.weekdays).toEqual([true, true, true, false, false, true, true]);
  });
  it("出現過的時間與航點，次數多的在前", () => {
    expect(h.observed[0]).toMatchObject({ dir: "dep", place: "福岡", sched: "07:00", n: 5 });
  });
  it("沒有這班、沒有資料時回 null", () => {
    expect(flightHistory(store, new Set(["XX1"]), "2026-12-07")).toBeNull();
    expect(flightHistory(null, keys, "2026-12-07")).toBeNull();
    expect(flightHistory({ since: "2026-12-10", days: {} }, keys, "2026-12-07")).toBeNull();
  });
  it("已結束 5 班以上才給準點率", () => {
    const many: DelayStore = { since: "2026-12-01", days: Object.fromEntries(["01", "02", "03", "04", "05"].map((d) => [`2026-12-${d}`, day(e({ code: "CI110", sched: "07:00" }))])) };
    expect(flightHistory(many, keys, "2026-12-06")!.onTimePct).toBe(100);
  });
});

describe("boardKeys", () => {
  it("所有看板上記錄過的班號（鍵）", () => {
    const k = boardKeys(store);
    expect([...k.keys()].toSorted()).toEqual(["BR101", "CI110"]);
    expect(k.get("BR101")).toMatchObject({ place: "福岡", dir: "dep" });
  });
  it("沒資料回空", () => {
    expect(boardKeys(null).size).toBe(0);
  });
});

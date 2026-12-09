import { describe, expect, it } from "vitest";
import { BOARD_PLACES, timetable } from "@/features/airport-distance/lib/route-timetable";
import { DESTINATIONS } from "@/features/airport-distance/lib/popular-routes";
import type { DelayStore } from "@/features/airports/lib/airport-delays";

const e = (code: string, dir: "dep" | "arr", place: string, sched: string) => [`${code}|${dir}|${sched}`, { code, dir, place, sched, changed: null, kind: "done" as const }] as const;
const store: DelayStore = {
  since: "2026-11-25",
  days: {
    "2026-11-25": Object.fromEntries([e("BR120", "dep", "福岡", "15:30"), e("IT270", "dep", "福岡", "14:25"), e("BR119", "arr", "福岡", "22:00")]),
    "2026-11-26": Object.fromEntries([e("BR120", "dep", "福岡", "15:30")]),
    "2026-11-27": Object.fromEntries([e("BR120", "dep", "福岡", "15:30"), e("IT270", "dep", "福岡", "15:25")]),
    "2026-11-28": Object.fromEntries([e("IT270", "dep", "福岡", "15:25"), e("BR108", "dep", "東京/成田", "07:00")]),
    "2026-11-29": Object.fromEntries([e("BR120", "dep", "福岡", "09:00")]), // 今天（還沒過完）
  },
};

describe("航線時刻表", () => {
  it("只收同方向、同航點；依主要時間排序；時間不同的列出次數", () => {
    const t = timetable(store, "福岡", "dep", "2026-11-29")!;
    expect(t.rows.map((r) => r.code)).toEqual(["IT270", "BR120"]);
    const it270 = t.rows[0];
    expect(it270.main).toBe("15:25"); // 2 天 15:25、1 天 14:25
    expect(it270.others).toEqual([{ t: "14:25", n: 1 }]);
    expect(it270.airline).toBe("台灣虎航");
    expect(it270.seen).toBe(3);
  });
  it("今天沒過完：已過完的天數夠（≥3）就不算今天；每日最多班數", () => {
    const t = timetable(store, "福岡", "dep", "2026-11-29")!;
    expect(t.days).toBe(4);
    expect(t.to).toBe("2026-11-28");
    expect(t.rows.find((r) => r.code === "BR120")!.others).toEqual([]); // 今天的 09:00 沒算進去
    expect(t.perDayMax).toBe(2);
  });
  it("回程看抵達；沒有資料回 null", () => {
    expect(timetable(store, "福岡", "arr", "2026-11-29")!.rows.map((r) => r.code)).toEqual(["BR119"]);
    expect(timetable(store, "札幌", "dep", "2026-11-29")).toBeNull();
    expect(timetable(null, "福岡", "dep", "2026-11-29")).toBeNull();
  });
  it("七個主要日本航點都有對照（地方機場只有桃園出發，不在高雄看板）", () => {
    for (const d of DESTINATIONS.filter((x) => !x.only)) expect(BOARD_PLACES[d.code], d.code).toBeTruthy();
  });
});

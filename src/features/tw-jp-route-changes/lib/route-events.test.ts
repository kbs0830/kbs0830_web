import { describe, expect, it } from "vitest";
import type { WeeklySnapshot } from "@scripts/lib/air-weekly.js";
import { countKinds } from "./kinds";
import { buildEvents, describeEvent, routeChangesData, TW_AIRPORTS } from "./route-events";

const weeks = ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"];
const snap = (routes: WeeklySnapshot["routes"], extra: Partial<WeeklySnapshot> = {}): WeeklySnapshot => ({
  source: "test",
  builtAt: "2026-12-12",
  tdxUpdated: "2026-12-12",
  coverTo: "2027-01-17",
  airlineTo: {},
  airportTo: {},
  weeks,
  routes,
  ...extra,
});

describe("buildEvents", () => {
  it("去程回程合成一筆，航空公司班號合併", () => {
    const ev = buildEvents(
      snap({
        "KHH-UKB": { JX360: [0, 0, 7, 7, 7] },
        "UKB-KHH": { JX361: [0, 0, 7, 7, 7] },
      }),
    );
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: "start", tw: "KHH", jp: "UKB", airline: "JX", week: "2026-12-28", newRoute: true });
    expect(ev[0].out?.codes).toEqual(["JX360"]);
    expect(ev[0].back?.codes).toEqual(["JX361"]);
    expect(describeEvent(ev[0])).toBe("星宇航空 高雄⇄神戶：12/28 那週起新開航線，每週 7 班");
  });

  it("只有單向有變化時註明；增減班算出差", () => {
    const ev = buildEvents(snap({ "TPE-OKA": { FD230: [5, 5, 5, 7, 7] } }));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: "increase", delta: 2, back: null });
    expect(describeEvent(ev[0])).toContain("每週 5 → 7 班");
    expect(describeEvent(ev[0])).toContain("只有去程有變");
  });

  it("沒排到的週（null）不算停飛", () => {
    const ev = buildEvents(snap({ "TPE-UKB": { UA1: [3, 3, 3, null, null] }, "UKB-TPE": { UA2: [3, 3, 3, null, null] } }));
    expect(ev).toEqual([]);
  });

  it("單週加班不算事件", () => {
    expect(buildEvents(snap({ "TPE-NRT": { BR1: [7, 7, 14, 7, 7] } }))).toEqual([]);
  });
});

describe("實際快照（public/air-schedule/tw-jp-weekly.json）", () => {
  const data = routeChangesData();
  it("每筆事件都有台灣端機場、中文名稱，週在快照範圍內", () => {
    expect(data.events.length).toBeGreaterThan(10);
    for (const e of data.events) {
      expect(TW_AIRPORTS).toContain(e.tw);
      expect(e.jp).not.toBe(e.tw);
      expect(data.weeks).toContain(e.week);
      expect(e.airlineName).not.toBe("");
      expect(e.out || e.back).toBeTruthy();
    }
  });
  it("日本機場都查得到中文名", () => {
    for (const jp of data.jpAirports) expect(describeEvent({ ...data.events.find((e) => e.jp === jp)! })).not.toMatch(new RegExp(`⇄${jp}`));
  });
  it("類型計數加起來＝事件數", () => {
    const c = countKinds(data.events);
    expect(c.start + c.stop + c.increase + c.decrease).toBe(data.events.length);
  });
});

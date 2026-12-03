import { describe, expect, it } from "vitest";
import { expandTrain, type RawTrain } from "./crossing";
import { answerCrossing, lineKey } from "./crossing-answer";

// 時空圖用的資料（2026-12-03）：route（這班車路線上有站名的站、累計里程）、lines（對方車在這條路線上的線）、事件的 pos 與 key。
// 路網：臺北 1000（里程 28.5）→ 萬華 1010（31.3）→ 板橋 1020（35.7）→ 浮洲 1030（38.1），都在西部幹線上
const raw = (no: string, stops: [string, number, number][]): RawTrain => ({ no, cls: "1131", dir: 1, line: 0, stops });
const A = expandTrain(raw("A1", [["1000", 480, 480], ["1030", 500, 500]]))!; // 往南，只停頭尾（萬華、板橋是經過站）
const B = expandTrain(raw("B1", [["1030", 480, 480], ["1000", 500, 500]]))!; // 對向
const C = expandTrain(raw("C1", [["1000", 470, 470], ["1020", 478, 478]]))!; // 同向、很早走，跟 A 沒有交集（時間不重疊以外的班）
const ans = answerCrossing([A, B, C], "A1")!;

describe("answerCrossing 的時空圖資料", () => {
  it("route：有站名的站、里程累計、頭尾有停、經過站不停", () => {
    expect(ans.route.map((r) => r.name.zh)).toEqual(["臺北", "萬華", "板橋", "浮洲"]);
    expect(ans.route.map((r) => r.pos)).toEqual([0, 2.8, 7.2, 9.6]);
    expect(ans.route.map((r) => r.stop)).toEqual([true, false, false, true]);
  });
  it("事件有 key 與位置：對向交會在路線中段（等速：兩車在 08:10 相遇，位置在一半）", () => {
    const e = ans.events.find((x) => x.other.no === "B1")!;
    expect(e.kind).toBe("cross");
    expect(e.key).toBe("B1");
    expect(e.pos).toBeGreaterThan(4);
    expect(e.pos).toBeLessThan(5.6);
  });
  it("lines：只收有事件的車；線在 route 上的點，時間遞增、站索引在範圍內", () => {
    expect(Object.keys(ans.lines)).toEqual(["B1"]);
    const pts = ans.lines.B1;
    expect(pts[0][0]).toBe(3); // 浮洲
    expect(pts.at(-1)![0]).toBe(0); // 臺北
    for (let i = 1; i < pts.length; i++) expect(pts[i][1]).toBeGreaterThanOrEqual(pts[i - 1][1]);
  });
  it("lineKey：前一天／後一天的複本加 ~，不跟本尊混在一起", () => {
    expect(lineKey("111", false)).toBe("111");
    expect(lineKey("111", true)).toBe("111~");
  });
  it("沒有這班車回 null", () => expect(answerCrossing([A], "9")).toBeNull());
});

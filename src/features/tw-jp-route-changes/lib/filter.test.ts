import { describe, expect, it } from "vitest";
import { bucketLabel, filterEvents, NO_FILTER, sortEvents, summarize, weekBuckets } from "./filter";
import type { EventView } from "./kinds";

const ev = (o: Partial<EventView>): EventView =>
  ({ id: "x", kind: "increase", tw: "TPE", jp: "NRT", airline: "BR", airlineName: "長榮航空", week: "2026-12-28", out: { before: 7, after: 14, codes: [] }, back: null, newRoute: false, resumed: false, delta: 7, text: "", twName: "桃園", jpName: "東京成田", ...o }) as EventView;

const list = [
  ev({ id: "a", kind: "start", tw: "KHH", jp: "UKB", airline: "JX", airlineName: "星宇航空", week: "2026-12-28", delta: 7, twName: "高雄", jpName: "神戶" }),
  ev({ id: "b", kind: "stop", tw: "TPE", jp: "KUH", week: "2026-12-28", delta: -2, jpName: "釧路" }),
  ev({ id: "c", kind: "increase", tw: "TPE", jp: "KIX", week: "2027-01-11", delta: 7 }),
  ev({ id: "d", kind: "decrease", tw: "KHH", jp: "OKA", week: "2027-02-15", delta: -4, twName: "高雄" }),
];

describe("filter / sort", () => {
  it("機場、類型、週一起篩", () => {
    expect(filterEvents(list, NO_FILTER)).toHaveLength(4);
    expect(filterEvents(list, { ...NO_FILTER, tw: "KHH" }).map((e) => e.id)).toEqual(["a", "d"]);
    expect(filterEvents(list, { ...NO_FILTER, tw: "KHH", kind: "start" }).map((e) => e.id)).toEqual(["a"]);
    expect(filterEvents(list, { ...NO_FILTER, week: "2026-12-28" }).map((e) => e.id)).toEqual(["a", "b"]);
    expect(filterEvents(list, { ...NO_FILTER, jp: "KIX" }).map((e) => e.id)).toEqual(["c"]);
  });
  it("日期早→晚、晚→早；變動班數大→小、小→大", () => {
    expect(sortEvents(list, "date", "asc").map((e) => e.id)).toEqual(["a", "b", "c", "d"]);
    expect(sortEvents(list, "date", "desc").map((e) => e.id)).toEqual(["d", "c", "a", "b"]);
    expect(sortEvents(list, "size", "desc").map((e) => e.id)).toEqual(["a", "c", "d", "b"]);
    expect(sortEvents(list, "size", "asc").map((e) => e.id)).toEqual(["b", "d", "a", "c"]);
  });
  it("不改動原陣列", () => {
    const copy = [...list];
    sortEvents(list, "date", "desc");
    expect(list).toEqual(copy);
  });
});

describe("summarize / weekBuckets", () => {
  it("有新開也有停飛：寫出名字", () => {
    const s = summarize(list, "全部台灣機場", "12/14～3/27");
    expect(s.headline).toBe("全部台灣機場：12/14～3/27 的表定班表有 4 項變化。");
    expect(s.detail).toContain("新開 1 項（星宇 高雄⇄神戶）");
    expect(s.detail).toContain("停飛 1 項");
    expect(s.detail).toContain("加班 1 項、減班 1 項");
  });
  it("沒有新開、停飛時明說沒有", () => {
    expect(summarize([list[2]], "桃園", "12/14～3/27").detail).toBe("沒有新開、沒有停飛、加班 1 項。");
  });
  it("沒有事件", () => {
    expect(summarize([], "台南", "12/14～2/28").headline).toContain("看不到新開");
  });
  it("週長條圖：往上＝新開＋加班，往下＝停飛＋減班", () => {
    const b = weekBuckets(list, ["2026-12-21", "2026-12-28", "2027-01-11"]);
    expect(b.map((x) => [x.up, x.down])).toEqual([[0, 0], [1, 1], [1, 0]]);
    expect(bucketLabel(b[1])).toBe("12/28～1/3：增加 1 項、減少 1 項");
    expect(bucketLabel(b[0])).toBe("12/21～12/27：沒有變化");
  });
});

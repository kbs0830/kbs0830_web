import { describe, expect, it } from "vitest";
import { originSlugs, originSummary } from "@/lib/tools/direct-flights-japan";

describe("直飛日本總表", () => {
  it("高雄 6 個城市有班次、都有航空公司", () => {
    const s = originSummary("khh")!;
    expect(s.withFlights.map((r) => r.dest.code).toSorted()).toEqual(["CTS", "FUK", "KIX", "NGO", "NRT", "OKA"]);
    expect(s.withFlights.every((r) => r.airlines.length > 0)).toBe(true);
    expect(s.title).toContain("高雄直飛日本有哪些？6 個城市");
  });
  it("沒資料的機場不寫航空公司、也不說有直飛", () => {
    const s = originSummary("rmq")!;
    expect(s.withFlights).toHaveLength(0);
    expect(s.others.length).toBeGreaterThan(0);
    expect(s.description).toContain("沒有");
  });
  it("英文版沒有漢字、未知機場回 null", () => {
    for (const slug of originSlugs()) {
      const s = originSummary(slug)!;
      expect(JSON.stringify(s.en), slug).not.toMatch(/\p{Script=Han}/u);
    }
    expect(originSummary("xxx")).toBeNull();
    expect(originSummary("KHH")).toBeNull();
  });
});

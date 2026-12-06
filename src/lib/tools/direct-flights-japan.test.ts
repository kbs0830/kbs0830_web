import { describe, expect, it } from "vitest";
import { originSlugs, originSummary } from "@/lib/tools/direct-flights-japan";

describe("直飛日本總表", () => {
  it("高雄：主要城市都有班次、都有航空公司、每週班次是各城市加總", () => {
    const s = originSummary("khh")!;
    const codes = s.withFlights.map((r) => r.dest.code);
    for (const c of ["FUK", "NRT", "KIX", "CTS", "OKA"]) expect(codes).toContain(c);
    expect(s.withFlights.every((r) => r.airlines.length > 0 && r.weekly > 0)).toBe(true);
    expect(s.weekly).toBe(s.withFlights.reduce((n, r) => n + r.weekly, 0));
    expect(s.source).toBe("tdx");
    expect(s.title).toMatch(/^高雄直飛日本有哪些？\d+ 個城市/);
    expect(s.description).toContain("交通部 TDX 航空表定");
  });
  it("桃園：航點比高雄多、含日本地方機場；TDX 表定的台南、台中也有直飛", () => {
    const tpe = originSummary("tpe")!;
    expect(tpe.withFlights.length).toBeGreaterThan(originSummary("khh")!.withFlights.length);
    expect(tpe.withFlights.map((r) => r.dest.code)).toEqual(expect.arrayContaining(["FUK", "NRT", "HIJ", "KMJ", "TOY"]));
    expect(originSummary("tnn")!.withFlights.map((r) => r.dest.code)).toContain("OKA");
    expect(originSummary("rmq")!.withFlights.length).toBeGreaterThan(0);
  });
  it("表定裡沒有直飛日本的機場不寫航空公司、也不說有直飛（用 TDX 沒有的松山 → 沒有的日本城市驗證）", () => {
    const s = originSummary("tsa")!;
    expect(s.withFlights.every((r) => r.dest.code === "HND")).toBe(true);
    expect(s.others.length).toBeGreaterThan(0);
    expect(s.others.every((r) => r.codes.length === 0 && r.airlines.length === 0)).toBe(true);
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

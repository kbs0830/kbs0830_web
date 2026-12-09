import { describe, expect, it } from "vitest";
import { originSlugs, originSummary } from "@/features/direct-flights-japan/lib/direct-flights-japan";

describe("直飛日本總表", () => {
  it("高雄：主要城市都有班次、都有航空公司、每週班次是各城市加總", () => {
    const s = originSummary("khh")!;
    const codes = s.withFlights.map((r) => r.dest.code);
    for (const c of ["FUK", "NRT", "KIX", "CTS", "OKA"]) expect(codes).toContain(c);
    expect(s.withFlights.every((r) => r.airlines.length > 0 && r.weekly > 0)).toBe(true);
    expect(s.weekly).toBe(s.withFlights.reduce((n, r) => n + r.weekly, 0));
    expect(s.source).toBe("tdx");
    expect(s.title).toMatch(/^高雄機場直飛日本有哪些城市？\d+ 個城市/);
    expect(s.description).toContain("交通部 TDX 航空表定");
  });
  it("桃園：航點比高雄多、含日本地方機場；TDX 表定的台南、台中也有直飛", () => {
    const tpe = originSummary("tpe")!;
    expect(tpe.withFlights.length).toBeGreaterThan(originSummary("khh")!.withFlights.length);
    expect(tpe.withFlights.map((r) => r.dest.code)).toEqual(expect.arrayContaining(["FUK", "NRT", "HIJ", "KMJ", "TOY"]));
    expect(originSummary("tnn")!.withFlights.map((r) => r.dest.code)).toContain("OKA");
    expect(originSummary("rmq")!.withFlights.length).toBeGreaterThan(0);
  });
  it("標題直接給答案、東京兩個機場不重複寫成「東京、東京」、只有一個城市時時間不寫成範圍", () => {
    const tpe = originSummary("tpe")!;
    expect(tpe.description).toContain("東京（成田）");
    expect(tpe.description).not.toMatch(/東京、東京/);
    // 成田＋羽田算一個城市：城市數比機場數少
    expect(tpe.cities).toBeLessThan(tpe.withFlights.length);
    expect(tpe.title).toContain(`${tpe.cities} 個城市`);
    expect(tpe.h1).toContain(`${tpe.cities} 個城市`);
    expect(tpe.title).toMatch(/^桃園機場直飛日本有哪些城市？\d+ 個城市、每週約 \d+ 班與飛行時間$/);
    const khh = originSummary("khh")!;
    expect(khh.title).toContain(`${khh.cities} 個城市`);
    const tnn = originSummary("tnn")!;
    if (tnn.withFlights.length === 1) {
      expect(tnn.title).toMatch(/^台南機場直飛日本有哪些城市？.+每週約 \d+ 班，班號與飛行時間$/);
      expect(tnn.description).not.toContain("～");
    }
    expect(tnn.description).toContain("台南機場（TNN）");
    expect(tnn.faq[0].q).toBe("台南直飛日本有哪些城市？有飛東京嗎？");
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

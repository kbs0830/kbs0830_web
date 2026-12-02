import { describe, expect, it } from "vitest";
import { TRA_STATIONS, lookupStations, normalizeQuery, stationsByLine } from "./station-codes";

describe("台鐵注音略號", () => {
  // 這 9 站在維基百科「國音電報」的主要車站列表有寫，拿來核對資料表有沒有解析錯位
  it.each([["臺北", "ㄊㄞ"], ["臺中", "ㄊㄓ"], ["臺南", "ㄊㄋ"], ["臺東", "ㄊㄞㄉ"], ["基隆", "ㄐㄌ"], ["七堵", "ㄑㄉ"], ["彰化", "ㄓㄤ"], ["高雄", "ㄍㄠ"], ["花蓮", "ㄌㄧㄢ"]])("%s ＝ %s", (name, code) => {
    expect(lookupStations(name)[0]).toMatchObject({ name, code });
  });
  it("台／臺、站字、空白都能查", () => {
    expect(normalizeQuery(" 台北站 ")).toBe("臺北");
    expect(lookupStations("台北站")[0].code).toBe("ㄊㄞ");
  });
  it("反查：注音 → 站名；丨視為ㄧ；沒有略號的站查得到站名、code 是 null", () => {
    expect(lookupStations("ㄊㄞ")[0].name).toBe("臺北");
    expect(lookupStations("ㄌ丨ㄢ")[0].name).toBe("花蓮");
    expect(lookupStations("新烏日")[0]).toMatchObject({ name: "新烏日", code: null });
  });
  it("略號不重複（反查才有唯一答案）、每站名在同一線只出現一次", () => {
    const codes = TRA_STATIONS.map((s) => s.code).filter(Boolean);
    expect(new Set(codes).size).toBe(codes.length);
    const keys = TRA_STATIONS.map((s) => `${s.line}/${s.name}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("略號只含注音字元", () => {
    for (const s of TRA_STATIONS) if (s.code) expect(s.code).toMatch(/^[\u3105-\u312f]+$/);
  });
  it("分組不漏站", () => {
    expect(stationsByLine().reduce((n, l) => n + l.stations.length, 0)).toBe(TRA_STATIONS.length);
  });
});

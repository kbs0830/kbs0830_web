import { describe, expect, it } from "vitest";
import { pathWords, pickRelated, type ToolCandidate } from "./related-tools";

const c = (href: string, name: string, keys: string): ToolCandidate => ({ href, to: href, name, line: "", keys: `${href.split("/").at(-1)} ${name} ${keys}`.toLowerCase() });
const LIST = [
  c("/tools/jpy", "日幣匯率", "jpy exchange rate 換匯"),
  c("/tools/japan-weather", "日本天氣", "japan weather 天氣"),
  c("/tools/luggage-rules", "台日行李規定速查", "luggage rules 行李 託運 液體"),
  c("/tools/airport-to-city", "日本機場到市區", "airport to city 機場"),
  c("/tools/airport-distance", "機場距離", "airport distance"),
  c("/tools/japan-entry", "日本入境", "japan entry"),
];

describe("pickRelated", () => {
  it("baggage-rules 對到行李規定（同義字 baggage→luggage）", () => {
    expect(pickRelated("/tools/baggage-rules", LIST)[0]?.href).toBe("/tools/luggage-rules");
  });
  it("airport-to-city/fukuoka 第一個是機場到市區", () => {
    expect(pickRelated("/tools/airport-to-city/fukuoka", LIST)[0]?.href).toBe("/tools/airport-to-city");
  });
  it("英文、日文網址前綴不影響", () => {
    expect(pickRelated("/en/tools/baggage-rules", LIST)[0]?.href).toBe("/tools/luggage-rules");
  });
  it("沒有對得上的字就回空陣列（退回固定推薦）", () => {
    expect(pickRelated("/tools/zzzqq", LIST)).toEqual([]);
    expect(pickRelated("/", LIST)).toEqual([]);
  });
  it("最多 limit 個", () => {
    expect(pickRelated("/tools/airport", LIST, 1).length).toBeLessThanOrEqual(1);
  });
  it("壞掉的百分比編碼不會丟例外", () => {
    expect(() => pickRelated("/tools/%E0%A4%A", LIST)).not.toThrow();
    expect(pathWords("/tools/Baggage_Rules.html")).toEqual(["baggage", "rules"]);
  });
});

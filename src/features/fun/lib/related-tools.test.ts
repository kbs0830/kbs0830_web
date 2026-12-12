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
  it("/japan、/fukuoka 這種只有地名的網址不算命中（退回固定推薦）", () => {
    expect(pickRelated("/japan", LIST)).toEqual([]);
    expect(pickRelated("/fukuoka", LIST)).toEqual([]);
    expect(pickRelated("/日本指南", LIST)).toEqual([]);
  });
  it("地名後面的字照樣比對：/japan-weather → 天氣", () => {
    expect(pickRelated("/japan-weather", LIST)[0]?.href).toBe("/tools/japan-weather");
  });
  it("power-bank-typo 的 typo 不影響，對到行李規定相關", () => {
    const L = [...LIST, c("/tools/power-bank", "行動電源", "power bank 行動電源")];
    expect(pickRelated("/tools/power-bank-typo", L)[0]?.href).toBe("/tools/power-bank");
  });
  it("中文網址：/行李規定 → 行李規定速查", () => {
    expect(pickRelated("/%E8%A1%8C%E6%9D%8E%E8%A6%8F%E5%AE%9A", LIST)[0]?.href).toBe("/tools/luggage-rules");
  });
  it("亂碼不命中", () => {
    expect(pickRelated("/xk9q-zzvv-wpl", LIST)).toEqual([]);
    expect(pickRelated("/%E0%A4%A", LIST)).toEqual([]);
  });
  it("預設最多 3 個", () => {
    const many = Array.from({ length: 6 }, (_, i) => c(`/tools/airport-${i}`, "機場", "airport"));
    expect(pickRelated("/airport", many).length).toBe(3);
  });
  it("最多 limit 個", () => {
    expect(pickRelated("/tools/airport", LIST, 1).length).toBeLessThanOrEqual(1);
  });
  it("壞掉的百分比編碼不會丟例外", () => {
    expect(() => pickRelated("/tools/%E0%A4%A", LIST)).not.toThrow();
    expect(pathWords("/tools/Baggage_Rules.html")).toEqual(["baggage", "rules"]);
  });
});

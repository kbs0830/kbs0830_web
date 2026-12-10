import { describe, expect, it } from "vitest";
import { flightKey, parseFlightNumber } from "./normalize";

const key = (s: string) => parseFlightNumber(s)?.key ?? null;

describe("parseFlightNumber：各種寫法都變成同一個鍵", () => {
  it("大小寫、空白、連字號", () => {
    for (const s of ["CI110", "ci110", "CI 110", "ci 110", "  Ci  110  ", "CI-110", "CI_110", "CI·110"]) expect(key(s)).toBe("CI110");
  });
  it("全形字母與數字", () => {
    expect(key("ＣＩ１１０")).toBe("CI110");
    expect(key("ｉｔ　７２０")).toBe("IT720");
  });
  it("前導零去掉（TDX 的 GK018 跟旅客寫的 GK18 是同一班）", () => {
    expect(key("CI0110")).toBe("CI110");
    expect(key("GK018")).toBe("GK18");
    expect(key("BR0106")).toBe("BR106");
  });
  it("航空公司代碼含數字：B7、7C、5J", () => {
    expect(key("B7 8689")).toBe("B78689");
    expect(key("b78689")).toBe("B78689");
    expect(key("7C 1234")).toBe("7C1234");
    expect(key("5J345")).toBe("5J345");
  });
  it("雷達呼號（ICAO 三碼）換成旅客看的班號", () => {
    expect(key("CAL110")).toBe("CI110");
    expect(key("EVA2195")).toBe("BR2195");
    expect(key("TTW720")).toBe("IT720");
    expect(key("UIA8689")).toBe("B78689");
  });
  it("句子裡夾著班號", () => {
    expect(key("班號 CI110")).toBe("CI110");
    expect(key("flight ci 110 please")).toBe("CI110");
    expect(key("我要查 JL 812 這班")).toBe("JL812");
  });
  it("共掛班號、尾碼字母", () => {
    expect(key("NH5802")).toBe("NH5802");
    expect(key("HX 123A")).toBe("HX123A");
  });
  it("回傳航空公司與數字", () => {
    expect(parseFlightNumber("it 0720")).toEqual({ key: "IT720", airline: "IT", num: 720, suffix: "" });
  });
  it("看不懂的回 null：空字串、全數字、沒有數字、數字太長、對照表沒有的三碼", () => {
    for (const s of ["", "   ", "110", "CI", "高雄", "CI12345", "ZZZ123", "1234567"]) expect(key(s)).toBeNull();
  });
  it("太長的輸入不會卡住（截斷）", () => {
    expect(parseFlightNumber("A".repeat(10_000))).toBeNull();
  });
});

describe("flightKey（表定資料的班號）", () => {
  it("像班號的轉成鍵，不像的原樣大寫", () => {
    expect(flightKey("GK018")).toBe("GK18");
    expect(flightKey("BR121")).toBe("BR121");
    expect(flightKey("xx")).toBe("XX");
  });
});

import { describe, expect, it } from "vitest";
import { DEFAULT_INPUT, calcLiving, lumpSum, nhi, residentTax, salaryIncome } from "./calc";
import { SOURCES } from "./rates";

// 數字都是用官方公布的率手算過的（見 rates.ts 的出處）；改率時兩邊一起改。
describe("給與所得（福岡市 令和8年度計算表）", () => {
  it("65 萬以下 0、190 萬未滿是收入 − 65 萬、190 萬以上用 A×2.8 − 8 萬", () => {
    expect(salaryIncome(650_999)).toBe(0);
    expect(salaryIncome(1_000_000)).toBe(350_000);
    expect(salaryIncome(1_899_999)).toBe(1_249_999);
    expect(salaryIncome(1_900_000)).toBe(1_250_000);
    expect(salaryIncome(3_000_000)).toBe(2_020_000); // 福岡市頁面的例：300 萬 → 202 萬
  });
  it("360 萬以上不在範圍：用 359 萬算", () => {
    expect(salaryIncome(9_000_000)).toBe(salaryIncome(3_599_999));
  });
});

describe("國保", () => {
  it("第一年（前年所得 0）：福岡市 均等割＋平等割 60,700 的 3 割", () => {
    const r = nhi("fukuoka", 0);
    expect(r).toEqual({ annual: 18_210, cut: 0.7, flat: 18_210, income: 0 });
  });
  it("東京 23 區：均等割 67,073（沒有平等割）的 3 割", () => {
    expect(nhi("tokyo", 0).annual).toBe(20_122);
  });
  it("所得 70 萬：5 割減額＋所得割 (70 − 43) 萬 × 9.00%", () => {
    const r = nhi("fukuoka", 700_000);
    expect(r.cut).toBe(0.5);
    expect(r.flat).toBe(30_350);
    expect(r.income).toBe(24_300);
    expect(r.annual).toBe(54_650);
  });
  it("減額的界線：43 萬 7 割、74 萬 5 割、100 萬 2 割、超過 0", () => {
    expect([430_000, 430_001, 740_000, 740_001, 1_000_000, 1_000_001].map((i) => nhi("fukuoka", i).cut)).toEqual([0.7, 0.5, 0.5, 0.2, 0.2, 0]);
  });
});

describe("住民稅", () => {
  it("合計所得 45 萬以下非課稅", () => {
    expect(residentTax("fukuoka", 450_000)).toBe(0);
  });
  it("超過 45 萬：均等割＋(所得 − 43 萬) × 10%", () => {
    expect(residentTax("fukuoka", 460_000)).toBe(5_500 + 3_000);
    expect(residentTax("tokyo", 460_000)).toBe(5_000 + 3_000);
  });
});

describe("脫退一時金（令和8年度）", () => {
  it("不到 6 個月 0、每 6 個月一階、60 個月封頂", () => {
    expect([5, 6, 11, 12, 24, 59, 60, 70].map(lumpSum)).toEqual([0, 53_760, 53_760, 107_520, 215_040, 483_840, 537_600, 537_600]);
  });
});

describe("每月合計", () => {
  it("預設（留學生、福岡、第一年、學生納付特例）：年金 0、國保約 1,500、住民稅 0", () => {
    const r = calcLiving(DEFAULT_INPUT);
    expect(r.living).toBe(121_000);
    expect(r.nhiMonthly).toBe(1_518);
    expect(r.pensionMonthly).toBe(0);
    expect(r.taxMonthly).toBe(0);
    expect(r.total).toBe(122_518);
    expect(r.income).toBe(96_547); // 1,114 × 20 × 52 ÷ 12
    expect(r.net).toBe(96_547 - 122_518);
  });
  it("打工度假者不能用學生納付特例：年金 17,920", () => {
    const r = calcLiving({ ...DEFAULT_INPUT, status: "wh", defer: true });
    expect(r.deferOk).toBe(false);
    expect(r.pensionMonthly).toBe(17_920);
  });
  it("第二年：前年收入用 時薪 × 工時 × 52 推算，國保與住民稅都出現", () => {
    const r = calcLiving({ ...DEFAULT_INPUT, stage: "later" });
    expect(r.prevSalary).toBe(1_158_560);
    expect(r.prevIncome).toBe(508_560);
    expect(r.nhiMonthly).toBe(3_118);
    expect(r.taxMonthly).toBe(1_113);
  });
  it("前年所得超過 128 萬就不能學生納付特例", () => {
    const r = calcLiving({ ...DEFAULT_INPUT, stage: "later", prevSalary: 2_500_000 });
    expect(r.deferOk).toBe(false);
  });
  it("留學生每週超過 28 小時要標警告；時薪低於最低工資也標", () => {
    expect(calcLiving({ ...DEFAULT_INPUT, hours: 29 }).overCap).toBe(true);
    expect(calcLiving({ ...DEFAULT_INPUT, hours: 28 }).overCap).toBe(false);
    expect(calcLiving({ ...DEFAULT_INPUT, status: "wh", hours: 40 }).overCap).toBe(false);
    expect(calcLiving({ ...DEFAULT_INPUT, wage: 1_000 }).belowMinWage).toBe(true);
  });
});

it("出處都是 https 且不重複", () => {
  const ids = SOURCES.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(SOURCES.every((s) => s.url.startsWith("https://"))).toBe(true);
});

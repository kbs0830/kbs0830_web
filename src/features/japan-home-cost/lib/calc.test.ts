import { describe, expect, it } from "vitest";
import { DEFAULT_INPUT, acquisitionTax, brokerCap, calcHome, newHalfYears, propertyTax, registrationTax, remittance, stampTax, usedDeduction, needsFxReport, type HomeInput } from "./calc";

// 日本買房・持有成本試算（2026-12-10）。期待值都是手算的：稅率出處見 rates.ts
const TODAY = "2026-12-10";
const base: HomeInput = { ...DEFAULT_INPUT, landValue: 4_000_000, bldgValue: 6_000_000, builtYear: 2010 };

describe("仲介手數料上限（告示 第二・第七）", () => {
  it("400 萬以上：分段 5.5%／4.4%／3.3% ＝ (價格×3%＋6 萬)×1.1", () => {
    expect(brokerCap(15_000_000)).toEqual({ cap: 561_000, lowPrice: false });
    expect(brokerCap(32_000_000).cap).toBe(Math.round((32_000_000 * 0.03 + 60_000) * 1.1));
  });
  it("200 萬以下 5.5%、400 萬 ＝ 110,000＋88,000", () => {
    expect(brokerCap(4_000_000).cap).toBe(330_000); // 400 萬也落在 800 萬以下特例：上限 33 萬
    expect(brokerCap(1_000_000).cap).toBe(330_000);
  });
  it("800 萬以下（低廉な空家等）上限 30 萬×1.1；剛好超過 800 萬回到一般公式", () => {
    expect(brokerCap(5_000_000)).toEqual({ cap: 330_000, lowPrice: true });
    expect(brokerCap(8_000_000)).toEqual({ cap: 330_000, lowPrice: true });
    expect(brokerCap(9_000_000)).toEqual({ cap: 363_000, lowPrice: false });
  });
});

describe("印紙稅（措置法 §91 減輕到 2027-03-31）", () => {
  it("1,000 萬超 5,000 萬以下：減輕 1 萬、本則 2 萬", () => {
    expect(stampTax(15_000_000, TODAY)).toEqual({ tax: 10_000, reduced: true });
    expect(stampTax(15_000_000, "2027-03-31").tax).toBe(10_000);
    expect(stampTax(15_000_000, "2027-04-01")).toEqual({ tax: 20_000, reduced: false });
  });
  it("5,000 萬超 1 億以下：減輕 3 萬", () => {
    expect(stampTax(60_000_000, TODAY).tax).toBe(30_000);
  });
});

describe("登錄免許稅", () => {
  it("中古、沒自己住：土地 1.5%、建物 2%", () => {
    expect(registrationTax(base, 4_000_000, 6_000_000, TODAY)).toMatchObject({ land: 60_000, bldg: 120_000 });
  });
  it("自己住＋50㎡以上＋1982 年以後：建物 0.3%；35㎡ 不符合 → 2%", () => {
    expect(registrationTax({ ...base, selfUse: true, area: 55 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(18_000);
    expect(registrationTax({ ...base, selfUse: true, area: 35 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(120_000);
    expect(registrationTax({ ...base, selfUse: true, area: 55, builtYear: 1980 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(120_000);
  });
  it("住宅減輕 2027-04-01 起回到 2%；土地 1.5% 到 2029-03-31", () => {
    expect(registrationTax({ ...base, selfUse: true, area: 55 }, 4_000_000, 6_000_000, "2027-04-01").bldg).toBe(120_000);
    expect(registrationTax(base, 4_000_000, 6_000_000, "2029-03-31").land).toBe(60_000);
    expect(registrationTax(base, 4_000_000, 6_000_000, "2029-04-01").land).toBe(80_000);
  });
  it("新成屋是所有權保存：本則 0.4%、自己住 0.15%", () => {
    expect(registrationTax({ ...base, isNew: true }, 4_000_000, 6_000_000, TODAY).bldg).toBe(24_000);
    expect(registrationTax({ ...base, isNew: true, selfUse: true, area: 60 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(9_000);
  });
});

describe("不動產取得稅（住宅特例 3%、宅地 1/2）", () => {
  it("中古、沒自己住：沒有控除，建物 3%、土地 1/2×3%", () => {
    expect(acquisitionTax(base, 4_000_000, 6_000_000, TODAY)).toMatchObject({ bldg: 180_000, land: 60_000, housing: false, relief: 0 });
  });
  it("中古＋自己住＋1998 年以後：控除 1,200 萬 → 建物 0；土地減額不知道面積時用最低 45,000", () => {
    const r = acquisitionTax({ ...base, selfUse: true, area: 55 }, 4_000_000, 6_000_000, TODAY);
    expect(r).toMatchObject({ bldg: 0, land: 15_000, deduction: 12_000_000, reliefEstimated: true });
  });
  it("土地減額：㎡單價(1/2)×床面積×2×3%，比稅額大就到 0", () => {
    const r = acquisitionTax({ ...base, selfUse: true, area: 55, landArea: 20 }, 4_000_000, 6_000_000, TODAY);
    expect(r.relief).toBe(330_000);
    expect(r.land).toBe(0);
  });
  it("控除額依新築年：1985 → 420 萬、1988 → 450 萬、1995 → 1,000 萬、1980 → 0（要耐震證明）", () => {
    expect(usedDeduction(1985)).toBe(4_200_000);
    expect(usedDeduction(1988)).toBe(4_500_000);
    expect(usedDeduction(1995)).toBe(10_000_000);
    expect(usedDeduction(1980)).toBe(0);
    expect(acquisitionTax({ ...base, selfUse: true, area: 60, builtYear: 1985 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(54_000);
  });
  it("面積 40㎡ 未滿：新成屋也沒有控除", () => {
    expect(acquisitionTax({ ...base, isNew: true, area: 35 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(180_000);
    expect(acquisitionTax({ ...base, isNew: true, area: 45 }, 4_000_000, 6_000_000, TODAY).bldg).toBe(0);
  });
  it("2027-04-01 起特例到期：本則 4%、土地不再 1/2", () => {
    expect(acquisitionTax(base, 4_000_000, 6_000_000, "2027-04-01")).toMatchObject({ bldg: 240_000, land: 160_000 });
  });
});

describe("固定資產稅・都市計畫稅", () => {
  it("建物 1.4%＋0.3%、土地 1/6×1.4%＋1/3×0.3%", () => {
    expect(propertyTax({ area: 35, cityPlanRate: 0.003 }, 4_000_000, 6_000_000, 2028, false)).toEqual({ fixedBldg: 84_000, fixedLand: 9_333, cityBldg: 18_000, cityLand: 4_000 });
  });
  it("新築減額：120㎡ 以下建物的固定資產稅減半，超過的只有 120㎡ 部分；都市計畫稅不減", () => {
    expect(propertyTax({ area: 35, cityPlanRate: 0.003 }, 4_000_000, 6_000_000, 2028, true)).toMatchObject({ fixedBldg: 42_000, cityBldg: 18_000 });
    expect(propertyTax({ area: 150, cityPlanRate: 0.003 }, 4_000_000, 6_000_000, 2028, true).fixedBldg).toBe(50_400);
  });
  it("減額年數：3 層以上耐火 5 年度；2026 年以前新築要 50㎡ 以上、2027 年以後 40㎡", () => {
    expect(newHalfYears({ builtYear: 2025, area: 55, fireproof: true }, 2026)).toEqual([1, 2, 3, 4]);
    expect(newHalfYears({ builtYear: 2025, area: 55, fireproof: false }, 2026)).toEqual([1, 2]);
    expect(newHalfYears({ builtYear: 2025, area: 35, fireproof: true }, 2026)).toEqual([]);
    expect(newHalfYears({ builtYear: 2027, area: 45, fireproof: true }, 2026)).toEqual([2, 3, 4, 5, 6]);
  });
  it("免稅點：家屋 20 萬（2027 年度起 30 萬）、土地 30 萬", () => {
    expect(propertyTax({ area: 20, cityPlanRate: 0.003 }, 1_500_000, 250_000, 2026, false)).toEqual({ fixedBldg: 1_750 * 2, fixedLand: 0, cityBldg: 750, cityLand: 0 });
    expect(propertyTax({ area: 20, cityPlanRate: 0.003 }, 1_500_000, 250_000, 2027, false).fixedBldg).toBe(0);
  });
});

describe("10 年合計", () => {
  const inp: HomeInput = { ...base, mgmt: 10_000, repair: 5_000, otherYear: 0, scenario: "flat" };
  it("不漲：每年 稅 115,333＋管理修繕 180,000 → 10 年 2,953,330", () => {
    const r = calcHome(inp, TODAY);
    expect(r.rows[0]).toMatchObject({ tax: 115_333, fees: 180_000, total: 295_333 });
    expect(r.rows.at(-1)!.cumulative).toBe(2_953_330);
  });
  it("修繕積立金第 6 年起 2 倍：多 5 年 × 60,000；溫和 1.3 倍多 5 × 18,000", () => {
    const r = calcHome(inp, TODAY);
    expect(r.cumulative.double.at(-1)).toBe(2_953_330 + 300_000);
    expect(r.cumulative.mild.at(-1)).toBe(2_953_330 + 90_000);
    expect(calcHome({ ...inp, scenario: "double" }, TODAY).rows[5].fees).toBe(240_000);
  });
  it("第 1 年明細加起來等於第 1 年總額", () => {
    const r = calcHome(inp, TODAY);
    expect(r.yearTotal).toBe(r.rows[0].total);
  });
});

describe("估算與匯款", () => {
  it("沒填評價額：成交價 × 30%，土地 40%、建物 60%，標成估算", () => {
    const r = calcHome({ ...DEFAULT_INPUT, price: 15_000_000 }, TODAY);
    expect(r.notes).toMatchObject({ valueEstimated: true, landValue: 1_800_000, bldgValue: 2_700_000 });
    expect(r.once.find((l) => l.id === "acqBldg")!.basis).toBe("est");
  });
  it("沒填管理費、修繕積立金：全國平均 11,503／戶、國交省目安 335 円/㎡ × 35㎡", () => {
    const r = calcHome(DEFAULT_INPUT, TODAY);
    expect(r.year.find((l) => l.id === "mgmt")!.amount).toBe(11_503 * 12);
    expect(r.year.find((l) => l.id === "repair")!.amount).toBe(Math.round(335 * 35) * 12);
  });
  it("不透過仲介就沒有仲介費", () => {
    expect(calcHome({ ...DEFAULT_INPUT, agent: false }, TODAY).once.find((l) => l.id === "broker")!.amount).toBe(0);
  });
  it("SHA：中間行扣費要加在匯款上；BEN：台灣手續費也從匯款扣；OUR：全部另付", () => {
    expect(remittance(1_000_000, "SHA", 600, 3_000, 0.2)).toEqual({ needJpy: 1_000_000, sendJpy: 1_003_000, payTwd: 600 });
    expect(remittance(1_000_000, "BEN", 600, 3_000, 0.2)).toEqual({ needJpy: 1_000_000, sendJpy: 1_006_000, payTwd: 0 });
    expect(remittance(1_000_000, "OUR", 600, 3_000, 0.2)).toEqual({ needJpy: 1_000_000, sendJpy: 1_000_000, payTwd: 1_200 });
  });
  it("新臺幣 50 萬以上要填外匯申報書", () => {
    expect(needsFxReport(499_999)).toBe(false);
    expect(needsFxReport(500_000)).toBe(true);
  });
});

describe("工具預設值（FAQ「約 76 萬日圓、5% 左右」與 E2E 引用的數字）", () => {
  const r = calcHome(DEFAULT_INPUT, TODAY);
  it("一次性：仲介 561,000＋取得稅 81,000＋27,000＋登錄 54,000＋27,000＋印紙 10,000 ＝ 760,000", () => {
    expect(r.onceTotal).toBe(760_000);
    expect(r.onceTotal / DEFAULT_INPUT.price).toBeCloseTo(0.0507, 4);
  });
  it("每年 330,636；10 年：不漲 3,306,360、溫和 3,517,440、2 倍 4,009,860", () => {
    expect(r.yearTotal).toBe(330_636);
    expect(r.cumulative.flat.at(-1)).toBe(3_306_360);
    expect(r.cumulative.mild.at(-1)).toBe(3_517_440);
    expect(r.cumulative.double.at(-1)).toBe(4_009_860);
  });
});

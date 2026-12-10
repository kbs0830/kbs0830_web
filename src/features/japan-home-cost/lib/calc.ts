import { ACQ, BROKER, FIXED, REG, REPAIR_GUIDE, STAMP, STAMP_REDUCED_UNTIL, SURVEY, TW_FX, type RepairBucket } from "./rates";

// 日本買房・持有成本試算的計算（2026-12-10）。純函式：瀏覽器跟單元測試共用，不碰網路與 Date.now()（今天的日期由呼叫端傳 asOf）。
// 規則與出處都在 rates.ts；這裡只把規則套上去。簡化的地方（工具頁「怎麼算的」有寫）：
// - 面積條件一律用「專有面積」判斷（不動產取得稅實際含共用部分持分，略大）
// - 固定資產稅用評價額直接算（不算負擔調整，實際課稅標準可能更低）；評價額 10 年不變（實際每 3 年評價替え，建物通常往下）
// - 年份只到「年」：跨年度邊界的那一年取對使用者比較不利（稅比較多）的那一邊

export type Remit = "OUR" | "SHA" | "BEN";
export type Scenario = "flat" | "mild" | "double";
export const SCENARIOS: readonly Scenario[] = ["flat", "mild", "double"];
/** 修繕積立金情境：第 6 年起乘上這個倍數（假設，不是預測） */
export const SCENARIO_FACTOR: Record<Scenario, number> = { flat: 1, mild: 1.3, double: 2 };
export const SCENARIO_FROM_YEAR = 6;
export const YEARS = 10;

/** 沒有評價額時的估算：評價額合計 ＝ 成交價 × 30%，其中土地 40%、建物 60%。沒有官方比例，只是讓數字不是 0 的假設 */
export const EST = { valueRatio: 0.3, landShare: 0.4 } as const;

export interface HomeInput {
  /** 成交價（日圓；仲介費上限用「不含消費稅」的價格算，賣方是業者時建物部分含消費稅，結果會略高） */
  price: number;
  /** 專有面積（㎡） */
  area: number;
  /** 新築年（西元） */
  builtYear: number;
  /** 新成屋：沒人住過、跟建商買（所有權保存登記、新築減額） */
  isNew: boolean;
  /** 自己住進去（在日本設住民票）：中古取得稅控除、登錄免許稅住宅減輕的條件 */
  selfUse: boolean;
  /** 透過仲介買（跟建商直接買通常沒有仲介費） */
  agent: boolean;
  /** 固定資產評價額（土地持分），不知道填 null → 估算 */
  landValue: number | null;
  /** 固定資產評價額（建物），不知道填 null → 估算 */
  bldgValue: number | null;
  /** 土地持分面積（㎡），住宅用土地減額用；不知道填 null → 用最低 45,000 日圓 */
  landArea: number | null;
  /** 都市計畫稅率（上限 0.3%，福岡市 0.3%） */
  cityPlanRate: number;
  /** 3 層以上耐火建築（多數公寓）：新築減額 5 年度，不然 3 年度 */
  fireproof: boolean;
  /** 管理費（日圓／月），null → 全國平均 */
  mgmt: number | null;
  /** 修繕積立金（日圓／月），null → 國交省目安 × 面積 */
  repair: number | null;
  repairBucket: RepairBucket;
  /** 司法書士報酬等（一次，沒有法定價） */
  scrivener: number;
  /** 其他一次性（信託口座、納稅管理人申請…） */
  otherOnce: number;
  /** 其他每年（火災保險、納稅管理人年費…） */
  otherYear: number;
  scenario: Scenario;
  remit: Remit;
  /** 台灣端匯出手續費＋郵電費（新台幣） */
  twFee: number;
  /** 中間行＋收款行扣的費用（日圓） */
  midFee: number;
}

export const DEFAULT_INPUT: HomeInput = {
  price: 15_000_000,
  area: 35,
  builtYear: 2015,
  isNew: false,
  selfUse: false,
  agent: true,
  landValue: null,
  bldgValue: null,
  landArea: null,
  cityPlanRate: 0.003,
  fireproof: true,
  mgmt: null,
  repair: null,
  repairBucket: "s5k",
  scrivener: 0,
  otherOnce: 0,
  otherYear: 0,
  scenario: "mild",
  remit: "SHA",
  twFee: 0,
  midFee: 0,
};

export type OnceId = "acqLand" | "acqBldg" | "regLand" | "regBldg" | "stamp" | "broker" | "scrivener" | "otherOnce";
/** law＝照法定稅率算、est＝用了估算的數字、input＝使用者填的 */
export type Basis = "law" | "est" | "input";
export interface OnceLine {
  id: OnceId;
  amount: number;
  basis: Basis;
}
export type YearId = "fixedBldg" | "fixedLand" | "cityBldg" | "cityLand" | "mgmt" | "repair" | "otherYear";
export interface YearLine {
  id: YearId;
  amount: number;
  basis: Basis;
}
export interface YearRow {
  /** 第幾年（1～10） */
  n: number;
  tax: number;
  fees: number;
  other: number;
  total: number;
  cumulative: number;
}

/** 計算過程的狀態，給畫面寫「為什麼是這個數字」 */
export interface Notes {
  valueEstimated: boolean;
  landValue: number;
  bldgValue: number;
  mgmtEstimated: boolean;
  repairEstimated: boolean;
  repairPerSqm: number;
  /** 不動產取得稅：建物有沒有控除、控除多少 */
  acqDeduction: number;
  acqHousing: boolean;
  /** 住宅用土地減額（0＝不適用） */
  landRelief: number;
  landReliefEstimated: boolean;
  /** 登錄免許稅建物用的稅率 */
  regBldgRate: number;
  regLandRate: number;
  stampReduced: boolean;
  brokerLowPrice: boolean;
  /** 新築減額涵蓋前 10 年的哪幾年（第 n 年） */
  newHalfYears: number[];
}

export interface HomeResult {
  once: OnceLine[];
  onceTotal: number;
  /** 第 1 年的明細 */
  year: YearLine[];
  yearTotal: number;
  /** 目前選的情境，10 年逐年 */
  rows: YearRow[];
  /** 三個情境的 10 年累計（畫折線用） */
  cumulative: Record<Scenario, number[]>;
  notes: Notes;
  /** 匯款：要匯多少日圓、台灣端另付多少新台幣 */
  remit: RemitResult;
}

export interface RemitResult {
  /** 要在日本付掉的日圓（成交價＋一次性費用） */
  needJpy: number;
  /** 匯出時要填的金額（日圓）：SHA／BEN 要把會被扣掉的費用加上去 */
  sendJpy: number;
  /** 台灣端另外付的手續費（新台幣） */
  payTwd: number;
}

const floor = Math.floor;
const onOrBefore = (asOf: string, until: string) => asOf <= until;

/** 仲介手數料上限（含消費稅）：價格分段 × 5.5%／4.4%／3.3%；800 萬以下的「低廉な空家等」特例上限 33 萬（含稅） */
export function brokerCap(price: number): { cap: number; lowPrice: boolean } {
  let rest = Math.max(0, price);
  let prev = 0;
  let fee = 0;
  for (const [upTo, rate] of BROKER.tiers) {
    const slice = Math.min(rest, upTo - prev);
    if (slice <= 0) break;
    fee += slice * rate;
    rest -= slice;
    prev = upTo;
  }
  const normal = floor(fee + 1e-6);
  if (price > 0 && price <= BROKER.lowPriceMax) return { cap: Math.max(normal, BROKER.lowPriceCap), lowPrice: true };
  return { cap: normal, lowPrice: false };
}

/** 印紙稅（買方自己那一份契約書）：2027-03-31 前作成用減輕稅額 */
export function stampTax(price: number, asOf: string): { tax: number; reduced: boolean } {
  if (price <= 10_000) return { tax: 0, reduced: false }; // 1 萬日圓未滿非課稅
  const reduced = onOrBefore(asOf, STAMP_REDUCED_UNTIL) && price > 100_000;
  if (price <= 100_000) return { tax: 200, reduced: false };
  const row = STAMP.find(([upTo]) => price <= upTo)!;
  return { tax: reduced ? row[2] : row[1], reduced };
}

/** 中古住宅的取得稅控除額（依新築年；1981 年以前要耐震證明，工具不算 → 0） */
export function usedDeduction(builtYear: number): number {
  return ACQ.usedDeduction.find((d) => builtYear >= d.fromYear)?.amount ?? 0;
}

/** 不動產取得稅（建物＋土地）。housing＝建物符合住宅控除（新成屋，或中古＋自己住＋面積＋年份） */
export function acquisitionTax(i: Pick<HomeInput, "isNew" | "selfUse" | "area" | "builtYear" | "landArea">, landValue: number, bldgValue: number, asOf: string) {
  const areaOk = i.area >= ACQ.minArea && i.area <= ACQ.maxArea;
  const deduction = !areaOk ? 0 : i.isNew ? ACQ.newDeduction : i.selfUse ? usedDeduction(i.builtYear) : 0;
  const housing = deduction > 0;
  const special = onOrBefore(asOf, ACQ.housingUntil);
  const rate = special ? ACQ.housing : ACQ.standard;
  // 免稅點用控除前的價格判斷（保守：比較不會被判成免稅）
  const bldg = bldgValue < ACQ.exemptHouseBought ? 0 : floor(Math.max(0, bldgValue - deduction) * rate);
  const landBase = onOrBefore(asOf, ACQ.landHalfUntil) ? landValue / 2 : landValue;
  let land = landBase < ACQ.exemptLand ? 0 : floor(landBase * rate);
  let relief = 0;
  let reliefEstimated = false;
  if (housing && land > 0) {
    if (i.landArea && i.landArea > 0) {
      const unit = landBase / i.landArea;
      relief = Math.max(ACQ.landReliefMin, floor(unit * Math.min(i.area * 2, ACQ.landReliefAreaCap) * ACQ.housing));
    } else {
      relief = ACQ.landReliefMin;
      reliefEstimated = true;
    }
    land = Math.max(0, land - relief);
  }
  return { bldg, land, deduction, housing, relief, reliefEstimated };
}

/** 登錄免許稅（所有權移轉；新成屋建物是保存登記） */
export function registrationTax(i: Pick<HomeInput, "isNew" | "selfUse" | "area" | "builtYear">, landValue: number, bldgValue: number, asOf: string) {
  const landRate = onOrBefore(asOf, REG.landTransferUntil) ? REG.landTransfer : REG.transfer;
  const homeOk = i.selfUse && i.area >= REG.homeMinArea && onOrBefore(asOf, REG.homeUntil) && (i.isNew || i.builtYear >= REG.homeMinYear);
  const bldgRate = i.isNew ? (homeOk ? REG.homePreserve : REG.preserve) : homeOk ? REG.homeTransfer : REG.transfer;
  return { land: floor(landValue * landRate), bldg: floor(bldgValue * bldgRate), landRate, bldgRate };
}

/** 新築住宅減額涵蓋第幾年（第 1 年＝asOf 的隔年度，賦課期日 1/1） */
export function newHalfYears(i: Pick<HomeInput, "builtYear" | "area" | "fireproof">, asOfYear: number): number[] {
  const [min, max] = i.builtYear >= 2027 ? [FIXED.newMinArea, FIXED.newMaxArea] : [50, 280];
  // 2031-03-31 前新築才有；只填年份時 2031 年整年當作不適用（保守）
  if (i.area < min || i.area > max || i.builtYear >= 2031) return [];
  const span = i.fireproof ? FIXED.newYearsFireproof : FIXED.newYears;
  const out: number[] = [];
  for (let n = 1; n <= YEARS; n++) {
    const fy = asOfYear + n;
    if (fy >= i.builtYear + 1 && fy <= i.builtYear + span) out.push(n);
  }
  return out;
}

/** 某一年的固定資產稅＋都市計畫稅 */
export function propertyTax(i: Pick<HomeInput, "area" | "cityPlanRate">, landValue: number, bldgValue: number, fiscalYear: number, halved: boolean) {
  const exemptHouse = fiscalYear >= 2027 ? FIXED.exemptHouseFrom2027 : FIXED.exemptHouse;
  const houseTaxed = bldgValue >= exemptHouse;
  const landBase = landValue * FIXED.landSmall;
  const landTaxed = landBase >= FIXED.exemptLand;
  const rate = Math.min(i.cityPlanRate, FIXED.cityPlanMax);
  let fixedBldg = houseTaxed ? bldgValue * FIXED.rate : 0;
  if (halved) fixedBldg -= fixedBldg * FIXED.newHalf * Math.min(1, FIXED.newHalfAreaCap / Math.max(i.area, 1));
  return {
    fixedBldg: floor(fixedBldg),
    fixedLand: landTaxed ? floor(landBase * FIXED.rate) : 0,
    cityBldg: houseTaxed ? floor(bldgValue * rate) : 0,
    cityLand: landTaxed ? floor(landValue * FIXED.cityPlanLandSmall * rate) : 0,
  };
}

/** 匯款：OUR 匯款人全付（費用另外付）、SHA 台灣端自己付＋中間／收款行從匯款扣、BEN 全部從匯款扣 */
export function remittance(needJpy: number, remit: Remit, twFee: number, midFee: number, rate: number | null): RemitResult {
  const twAsJpy = rate && rate > 0 ? twFee / rate : 0;
  if (remit === "OUR") return { needJpy, sendJpy: needJpy, payTwd: twFee + (rate ? midFee * rate : 0) };
  if (remit === "SHA") return { needJpy, sendJpy: needJpy + midFee, payTwd: twFee };
  return { needJpy, sendJpy: needJpy + midFee + Math.ceil(twAsJpy), payTwd: 0 };
}

/** 新台幣金額要不要填外匯申報書（新臺幣 50 萬以上） */
export const needsFxReport = (twd: number) => twd >= TW_FX.reportTwd;

export function repairPerSqm(bucket: RepairBucket): number {
  return (REPAIR_GUIDE.find((b) => b.id === bucket) ?? REPAIR_GUIDE[0]).avg;
}

/** 主計算。asOf＝今天（YYYY-MM-DD），決定特例有沒有過期、第 1 年是哪個年度；rate＝1 日圓幾新台幣（沒有就 null） */
export function calcHome(input: HomeInput, asOf: string, rate: number | null = null): HomeResult {
  const i = { ...input, price: Math.max(0, input.price), area: Math.max(0, input.area) };
  const valueEstimated = i.landValue === null || i.bldgValue === null;
  const estTotal = i.price * EST.valueRatio;
  const landValue = Math.max(0, i.landValue ?? floor(estTotal * EST.landShare));
  const bldgValue = Math.max(0, i.bldgValue ?? floor(estTotal * (1 - EST.landShare)));

  const acq = acquisitionTax(i, landValue, bldgValue, asOf);
  const reg = registrationTax(i, landValue, bldgValue, asOf);
  const stamp = stampTax(i.price, asOf);
  const broker = brokerCap(i.price);
  const valBasis: Basis = valueEstimated ? "est" : "law";
  const once: OnceLine[] = [
    { id: "broker", amount: i.agent ? broker.cap : 0, basis: "law" },
    { id: "acqBldg", amount: acq.bldg, basis: valBasis },
    { id: "acqLand", amount: acq.land, basis: valBasis === "est" || acq.reliefEstimated ? "est" : "law" },
    { id: "regBldg", amount: reg.bldg, basis: valBasis },
    { id: "regLand", amount: reg.land, basis: valBasis },
    { id: "stamp", amount: stamp.tax, basis: "law" },
    { id: "scrivener", amount: Math.max(0, i.scrivener), basis: "input" },
    { id: "otherOnce", amount: Math.max(0, i.otherOnce), basis: "input" },
  ];
  const onceTotal = once.reduce((s, l) => s + l.amount, 0);

  const asOfYear = Number(asOf.slice(0, 4));
  const halfYears = newHalfYears(i, asOfYear);
  const mgmtMonthly = i.mgmt ?? SURVEY.mgmtPerUnit;
  const perSqm = repairPerSqm(i.repairBucket);
  const repairMonthly = i.repair ?? Math.round(perSqm * i.area);
  const otherYear = Math.max(0, i.otherYear);

  const yearRows = (scenario: Scenario): YearRow[] => {
    const out: YearRow[] = [];
    let cum = 0;
    for (let n = 1; n <= YEARS; n++) {
      const t = propertyTax(i, landValue, bldgValue, asOfYear + n, halfYears.includes(n));
      const tax = t.fixedBldg + t.fixedLand + t.cityBldg + t.cityLand;
      const factor = n >= SCENARIO_FROM_YEAR ? SCENARIO_FACTOR[scenario] : 1;
      const fees = mgmtMonthly * 12 + Math.round(repairMonthly * factor) * 12;
      const total = tax + fees + otherYear;
      cum += total;
      out.push({ n, tax, fees, other: otherYear, total, cumulative: cum });
    }
    return out;
  };
  const rows = yearRows(i.scenario);
  const cumulative = Object.fromEntries(SCENARIOS.map((s) => [s, yearRows(s).map((r) => r.cumulative)])) as Record<Scenario, number[]>;

  const t1 = propertyTax(i, landValue, bldgValue, asOfYear + 1, halfYears.includes(1));
  const year: YearLine[] = [
    { id: "fixedBldg", amount: t1.fixedBldg, basis: valBasis },
    { id: "fixedLand", amount: t1.fixedLand, basis: valBasis },
    { id: "cityBldg", amount: t1.cityBldg, basis: valBasis },
    { id: "cityLand", amount: t1.cityLand, basis: valBasis },
    { id: "mgmt", amount: mgmtMonthly * 12, basis: i.mgmt === null ? "est" : "input" },
    { id: "repair", amount: repairMonthly * 12, basis: i.repair === null ? "est" : "input" },
    { id: "otherYear", amount: otherYear, basis: "input" },
  ];
  const yearTotal = year.reduce((s, l) => s + l.amount, 0);

  return {
    once,
    onceTotal,
    year,
    yearTotal,
    rows,
    cumulative,
    notes: {
      valueEstimated,
      landValue,
      bldgValue,
      mgmtEstimated: i.mgmt === null,
      repairEstimated: i.repair === null,
      repairPerSqm: perSqm,
      acqDeduction: acq.deduction,
      acqHousing: acq.housing,
      landRelief: acq.relief,
      landReliefEstimated: acq.reliefEstimated,
      regBldgRate: reg.bldgRate,
      regLandRate: reg.landRate,
      stampReduced: stamp.reduced,
      brokerLowPrice: i.agent && broker.lowPrice,
      newHalfYears: halfYears,
    },
    remit: remittance(i.price + onceTotal, i.remit, Math.max(0, i.twFee), Math.max(0, i.midFee), rate),
  };
}

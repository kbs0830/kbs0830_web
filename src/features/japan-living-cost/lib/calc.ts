import { MIN_WAGE, NHI, NHI_BASIC_DEDUCTION, NHI_CUTS, PENSION_MONTHLY, RESIDENT_BASIC_DEDUCTION, RESIDENT_EXEMPT_INCOME, RESIDENT_RATE, RESIDENT_TAX, STUDENT_DEFER_INCOME, STUDENT_WEEKLY_CAP, type City } from "./rates";

// 日本留學・打工度假每月預算（2026-12-12）。全部是「概算」：單人、40 歲未滿、沒有扶養、只有日本的打工薪資；
// 國保與住民稅都沒扣社會保險料控除（會多算一點）。房租、伙食這些由使用者自己填，工具不給「標準答案」。

export type Status = "student" | "wh";
/** first＝剛到日本的第一年（前年在日本沒有所得）；later＝第二年起（前年在日本有打工收入） */
export type Stage = "first" | "later";

export interface LivingInput {
  status: Status;
  city: City;
  stage: Stage;
  /** 每月：房租、伙食、交通、水電網路手機、其他 */
  rent: number;
  food: number;
  transit: number;
  utility: number;
  other: number;
  /** 學生納付特例（只有留學生能用，且前年所得要在基準內） */
  defer: boolean;
  /** 時薪、每週工時 */
  wage: number;
  hours: number;
  /** 前一年在日本的年收入（給與）；null＝用 時薪 × 每週工時 × 52 推算（只在 stage=later 用） */
  prevSalary: number | null;
}

export const DEFAULTS: Record<City, Pick<LivingInput, "rent" | "food" | "transit" | "utility" | "other" | "wage">> = {
  // 起點而已，不是統計：沒有官方的「留學生平均房租」可以引，請改成你自己查到的數字。時薪＝令和8年度最低工資
  fukuoka: { rent: 50_000, food: 35_000, transit: 6_000, utility: 15_000, other: 15_000, wage: MIN_WAGE.fukuoka },
  tokyo: { rent: 70_000, food: 38_000, transit: 8_000, utility: 15_000, other: 15_000, wage: MIN_WAGE.tokyo },
};

export const DEFAULT_INPUT: LivingInput = { status: "student", city: "fukuoka", stage: "first", ...DEFAULTS.fukuoka, defer: true, hours: 20, prevSalary: null };

/** 給與收入 → 給與所得（福岡市公布的 令和8年度（令和7年分）計算表；表只寫到 360 萬以上要另算，所以收入上限 359 萬） */
export const SALARY_CAP = 3_599_999;
export function salaryIncome(salary: number): number {
  const s = Math.min(Math.max(0, Math.floor(salary)), SALARY_CAP);
  if (s < 651_000) return 0;
  if (s < 1_900_000) return s - 650_000;
  const a = Math.floor(s / 4 / 1000) * 1000;
  return a * 2.8 - 80_000;
}

export interface NhiResult {
  /** 年額 */
  annual: number;
  /** 減額割合（0.7／0.5／0.2／0） */
  cut: number;
  /** 均等割＋平等割（減額後） */
  flat: number;
  /** 所得割 */
  income: number;
}
/** 國保保險料（年額）：income＝前年的給與所得 */
export function nhi(city: City, income: number): NhiResult {
  const r = NHI[city];
  const cut = NHI_CUTS.find((c) => income <= c.upTo)?.cut ?? 0;
  const flat = Math.round((r.perPerson + r.perHousehold) * (1 - cut));
  const inc = Math.round(Math.max(0, income - NHI_BASIC_DEDUCTION) * r.incomeRate);
  return { annual: flat + inc, cut, flat, income: inc };
}

/** 住民稅（年額，概算）：合計所得 ≤ 45 萬非課稅，否則 均等割＋（所得 − 43 萬）× 10% */
export function residentTax(city: City, income: number): number {
  if (income <= RESIDENT_EXEMPT_INCOME) return 0;
  return RESIDENT_TAX[city].perPerson + Math.round(Math.max(0, income - RESIDENT_BASIC_DEDUCTION) * RESIDENT_RATE);
}

export interface LivingResult {
  living: number;
  nhiMonthly: number;
  nhiCut: number;
  pensionMonthly: number;
  deferOk: boolean;
  deferOn: boolean;
  taxMonthly: number;
  total: number;
  /** 前年的給與收入／所得（stage=first 為 0） */
  prevSalary: number;
  prevIncome: number;
  income: number;
  net: number;
  overCap: boolean;
  belowMinWage: boolean;
}

export function calcLiving(i: LivingInput): LivingResult {
  const living = i.rent + i.food + i.transit + i.utility + i.other;
  const weeklyToMonth = 52 / 12;
  const income = Math.round(i.wage * i.hours * weeklyToMonth);
  const prevSalary = i.stage === "first" ? 0 : Math.min(i.prevSalary ?? Math.round(i.wage * i.hours * 52), SALARY_CAP);
  const prevIncome = salaryIncome(prevSalary);
  const n = nhi(i.city, prevIncome);
  const deferOk = i.status === "student" && prevIncome <= STUDENT_DEFER_INCOME;
  const deferOn = deferOk && i.defer;
  const pensionMonthly = deferOn ? 0 : PENSION_MONTHLY;
  const taxMonthly = i.stage === "first" ? 0 : Math.round(residentTax(i.city, prevIncome) / 12);
  const nhiMonthly = Math.round(n.annual / 12);
  const total = living + nhiMonthly + pensionMonthly + taxMonthly;
  return {
    living, nhiMonthly, nhiCut: n.cut, pensionMonthly, deferOk, deferOn, taxMonthly, total, prevSalary, prevIncome, income, net: income - total,
    overCap: i.status === "student" && i.hours > STUDENT_WEEKLY_CAP,
    belowMinWage: i.wage > 0 && i.wage < MIN_WAGE[i.city],
  };
}

/** 脫退一時金：繳了幾個月 → 金額（令和8年度）；不到 6 個月 0、60 個月以上封頂 */
export function lumpSum(paidMonths: number): number {
  const m = Math.min(Math.floor(paidMonths / 6) * 6, 60);
  return m < 6 ? 0 : m * 8_960;
}

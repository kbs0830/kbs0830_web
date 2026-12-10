// 日本買房・持有成本試算（2026-12-10）的稅率與參考值。每個數字都附官方出處與查證日；**不能憑記憶改**，要改先去出處查。
// 國稅廳網站 2026-12-09 起因「不審な通信」暫停服務（全站 503），國稅廳タックスアンサー讀不到，登錄免許稅、印紙稅、所得稅改用
// e-Gov 法令 API 讀法條原文（`laws.e-gov.go.jp/api/2/law_data/<lawId>?asof=2026-12-10`）。完整查證紀錄見 side-session-notes
// `japan-home-cost-research-2026-12-10.md`。期限快到的特例（EXPIRY）頁面會標「以官方最新公告為準」。

export const CHECKED = "2026-12-10";

export interface RateSource {
  id: string;
  zh: string;
  en: string;
  url: string;
}

const EGOV = (lawId: string) => `https://laws.e-gov.go.jp/law/${lawId}`;

export const SRC = {
  acqPref: { id: "acqPref", zh: "福岡県：不動産取得税（2026-06-15 更新）", en: "Fukuoka Prefecture: real estate acquisition tax (page updated 2026-06-15)", url: "https://www.pref.fukuoka.lg.jp/contents/fudousan.html" },
  acqMlit: { id: "acqMlit", zh: "國土交通省：不動産取得税に係る特例措置", en: "MLIT: special measures for real estate acquisition tax", url: "https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk2_000020.html" },
  localTaxLaw: { id: "localTaxLaw", zh: "地方税法（e-Gov 法令檢索）", en: "Local Tax Act (e-Gov law search)", url: EGOV("325AC0000000226") },
  regLaw: { id: "regLaw", zh: "登録免許税法 別表第一（e-Gov）", en: "Registration and License Tax Act, Appended Table 1 (e-Gov)", url: EGOV("342AC0000000035") },
  specialLaw: { id: "specialLaw", zh: "租税特別措置法 第72・72条の2・73・91条（e-Gov）", en: "Act on Special Measures Concerning Taxation, Arts. 72, 72-2, 73, 91 (e-Gov)", url: EGOV("332AC0000000026") },
  specialOrder: { id: "specialOrder", zh: "租税特別措置法施行令 第41・42条（住宅用家屋的條件）", en: "Enforcement Order of the Act on Special Measures Concerning Taxation, Arts. 41-42 (what counts as a home)", url: EGOV("332CO0000000043") },
  stampLaw: { id: "stampLaw", zh: "印紙税法 別表第一（e-Gov）", en: "Stamp Tax Act, Appended Table 1 (e-Gov)", url: EGOV("342AC0000000023") },
  brokerNotice: { id: "brokerNotice", zh: "國土交通省告示：宅建業者的報酬上限（最終改正 2024-06-21）", en: "MLIT notice on the maximum fees real estate agents may charge (last amended 2024-06-21)", url: "https://www.mlit.go.jp/totikensangyo/const/content/001750229.pdf" },
  brokerGuide: { id: "brokerGuide", zh: "國土交通省：不動產交易的仲介手續費（給消費者）", en: "MLIT: agent fees in real estate deals (for consumers)", url: "https://www.mlit.go.jp/totikensangyo/const/1_6_bf_000013.html" },
  fixedSoumu: { id: "fixedSoumu", zh: "総務省：固定資産税の概要", en: "Ministry of Internal Affairs and Communications: fixed asset tax overview", url: "https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/149767_08.html" },
  fukuokaCity: { id: "fukuokaCity", zh: "福岡市市税条例 第43条（1.4%）・第95条（0.3%）", en: "Fukuoka City tax ordinance, Art. 43 (1.4%) and Art. 95 (0.3%)", url: "https://www.city.fukuoka.lg.jp/d1w_reiki/reiki_honbun/q003RG00000302.html" },
  fukuokaCityPlan: { id: "fukuokaCityPlan", zh: "福岡市：都市計画税（住宅用地 1/3、2/3）", en: "Fukuoka City: city planning tax (housing land 1/3 and 2/3)", url: "https://www.city.fukuoka.lg.jp/zaisei/zeisei/life/koteisisanzei/006.html" },
  newHouse: { id: "newHouse", zh: "福岡市：新築住宅に対する減額措置（2026-04-20 更新）", en: "Fukuoka City: reduction for newly built homes (page updated 2026-04-20)", url: "https://www.city.fukuoka.lg.jp/zaisei/shisanzei/life/031_4.html" },
  repairGuide: { id: "repairGuide", zh: "國土交通省：マンションの修繕積立金に関するガイドライン（2024-06 改定）", en: "MLIT: guideline on condominium repair reserve funds (revised June 2024)", url: "https://www.mlit.go.jp/jutakukentiku/house/content/001747009.pdf" },
  condoSurvey: { id: "condoSurvey", zh: "國土交通省：令和5年度マンション総合調査（概要）", en: "MLIT: 2023 comprehensive condominium survey (summary)", url: "https://www.mlit.go.jp/jutakukentiku/house/content/001750161.pdf" },
  incomeLaw: { id: "incomeLaw", zh: "所得税法 第161・213条（非居住者 10%）", en: "Income Tax Act, Arts. 161 and 213 (10% for non-residents)", url: EGOV("340AC0000000033") },
  recoveryLaw: { id: "recoveryLaw", zh: "復興財源確保法 第13条（再乘 2.1%）", en: "Reconstruction Funding Act, Art. 13 (an extra 2.1% of the income tax)", url: EGOV("423AC0000000117") },
  twFx: { id: "twFx", zh: "中央銀行：外匯收支或交易申報辦法（2022-12-26 修正）", en: "Central Bank of the ROC (Taiwan): regulations on reporting foreign exchange (amended 2022-12-26)", url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0450009" },
  twRemit: { id: "twRemit", zh: "台新銀行：海外匯款常見問題（OUR／SHA／BEN）", en: "Taishin Bank: overseas remittance FAQ (OUR, SHA, BEN)", url: "https://www.taishinbank.com.tw/TSB/about-taishin/taishin-article/TSBankGridPage-000044-00002/" },
} as const satisfies Record<string, RateSource>;

export type SourceId = keyof typeof SRC;

/** 不動産取得税（地方税法 §73-15、福岡県頁） */
export const ACQ = {
  standard: 0.04, // 本則（住宅以外的家屋）
  housing: 0.03, // 住宅、土地的特例
  housingUntil: "2027-03-31",
  landHalfUntil: "2027-03-31", // 宅地評価土地 課稅標準 1/2
  /** 免税点（R8/4/1 以後取得）：課稅標準未滿這個數就不課 */
  exemptLand: 160_000,
  exemptHouseBought: 340_000, // 売買等で取得した家屋
  /** 新築住宅控除 */
  newDeduction: 12_000_000,
  /** 中古住宅：依新築日期的控除額（福岡県頁的表），year 是保守取法：跨年度的那一年取較低的那檔 */
  usedDeduction: [
    { fromYear: 1998, amount: 12_000_000 }, // H9/4/1 以後（1997 年 4 月以後也是，但只填年份時 1997 取低的那檔）
    { fromYear: 1990, amount: 10_000_000 }, // H1/4/1～H9/3/31
    { fromYear: 1986, amount: 4_500_000 }, // S60/7/1～H1/3/31
    { fromYear: 1982, amount: 4_200_000 }, // S57/1/1～S60/6/30
  ],
  /** 中古、新築控除的面積條件（R8/4/1 以後取得，含共用部分持分） */
  minArea: 40,
  maxArea: 240,
  /** 住宅用土地的減額：max(45,000, 土地㎡單價 × 床面積×2（上限 200㎡）× 3%)，R9/3/31 前單價用 1/2 */
  landReliefMin: 45_000,
  landReliefAreaCap: 200,
} as const;

/** 登録免許税（登録免許税法 別表第一、措置法 §72・72-2・73、施行令 §41・42） */
export const REG = {
  transfer: 0.02, // 所有権移転（売買）本則：土地、建物
  preserve: 0.004, // 所有権保存（新築）本則
  landTransfer: 0.015, // 土地売買 特例
  landTransferUntil: "2029-03-31",
  homeTransfer: 0.003, // 住宅用家屋 移転（自己居住、50㎡以上、S57 以後或耐震）
  homePreserve: 0.0015, // 住宅用家屋 保存（新築、自己居住）
  homeUntil: "2027-03-31",
  homeMinArea: 50, // 區分所有：專有部分 50㎡以上
  homeMinYear: 1982, // 昭和57年1月1日以後建築（之前要耐震證明，工具不算）
} as const;

/** 印紙税：不動産譲渡契約書（印紙税法 別表第一 一号、措置法 §91 軽減到 2027-03-31）。[上限（含）, 本則, 軽減] */
export const STAMP: readonly (readonly [number, number, number])[] = [
  [500_000, 400, 200],
  [1_000_000, 1_000, 500],
  [5_000_000, 2_000, 1_000],
  [10_000_000, 10_000, 5_000],
  [50_000_000, 20_000, 10_000],
  [100_000_000, 60_000, 30_000],
  [500_000_000, 100_000, 60_000],
  [1_000_000_000, 200_000, 160_000],
  [5_000_000_000, 400_000, 320_000],
  [Infinity, 600_000, 480_000],
];
export const STAMP_REDUCED_UNTIL = "2027-03-31";

/** 仲介手數料上限（告示 第二、第七）：價格（不含消費稅）分段 × 含稅比例 */
export const BROKER = {
  tiers: [
    [2_000_000, 0.055],
    [4_000_000, 0.044],
    [Infinity, 0.033],
  ] as const,
  lowPriceMax: 8_000_000, // 低廉な空家等：800 萬以下
  lowPriceCap: 330_000, // 30 萬 × 1.1（含稅）
} as const;

/** 固定資産税・都市計画税（地方税法 §349-3-2、§702-3、§702-4；福岡市市税条例 §43・§95） */
export const FIXED = {
  rate: 0.014,
  cityPlanMax: 0.003,
  landSmall: 1 / 6, // 小規模住宅用地（每戶 200㎡ 以下）
  cityPlanLandSmall: 1 / 3,
  exemptLand: 300_000,
  exemptHouse: 200_000, // 令和9年度（2027）起 30 萬
  exemptHouseFrom2027: 300_000,
  /** 新築住宅減額：120㎡ 部分 1/2，一般 3 年度、3 層以上耐火 5 年度；2031-03-31 前新築；R8/4/1 起新築 40～240㎡ */
  newHalf: 0.5,
  newHalfAreaCap: 120,
  newYears: 3,
  newYearsFireproof: 5,
  newMinArea: 40,
  newMaxArea: 240,
} as const;

/** 修繕積立金：國交省ガイドライン 2024-06 改定，計畫期間全體的平均（機械式停車場除外），円/㎡・月 */
export const REPAIR_GUIDE = [
  { id: "s5k", zh: "20 層以下、總樓地板 5,000㎡ 未滿", en: "Under 20 floors, total floor area under 5,000 m²", avg: 335, lo: 235, hi: 430 },
  { id: "s10k", zh: "20 層以下、5,000～10,000㎡", en: "Under 20 floors, 5,000–10,000 m²", avg: 252, lo: 170, hi: 320 },
  { id: "s20k", zh: "20 層以下、10,000～20,000㎡", en: "Under 20 floors, 10,000–20,000 m²", avg: 271, lo: 200, hi: 330 },
  { id: "s20kplus", zh: "20 層以下、20,000㎡ 以上", en: "Under 20 floors, 20,000 m² or more", avg: 255, lo: 190, hi: 325 },
  { id: "tower", zh: "20 層以上（塔式）", en: "20 floors or more (tower)", avg: 338, lo: 240, hi: 410 },
] as const;
export type RepairBucket = (typeof REPAIR_GUIDE)[number]["id"];

/** 令和5年度マンション総合調査：月／戶平均（停車場使用料充當除外），不分面積 */
export const SURVEY = { mgmtPerUnit: 11_503, repairPerUnit: 13_054 } as const;

/** 非居住者出售時買方源泉徵收：所得税 10% × (1 + 復興 2.1%) */
export const NONRES_WITHHOLD = 0.1021;

/** 台灣：外匯收支或交易申報辦法 */
export const TW_FX = { reportTwd: 500_000, perTxnUsdDocs: 500_000, yearlyUsd: 5_000_000 } as const;

/** 期限快到的特例：頁面標「以官方最新公告為準」 */
export const EXPIRY = [
  { zh: "不動產取得稅 住宅・土地 3%、宅地 1/2", en: "Acquisition tax: 3% for homes and land, half value for residential land", until: ACQ.housingUntil },
  { zh: "登錄免許稅 住宅用家屋 0.3%／0.15%", en: "Registration tax: 0.3% / 0.15% for an owner-occupied home", until: REG.homeUntil },
  { zh: "印紙稅 不動產讓渡契約書減輕", en: "Stamp tax reduction for property sale contracts", until: STAMP_REDUCED_UNTIL },
  { zh: "登錄免許稅 土地買賣 1.5%", en: "Registration tax: 1.5% for land bought", until: REG.landTransferUntil },
] as const;

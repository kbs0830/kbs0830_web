"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useJson } from "@/shared/client/hooks";
import { nf, twYmd } from "@/shared/format";
import Collapse from "@/shared/ui/Collapse";
import FloatingTotal from "@/shared/tool-kit/FloatingTotal";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { DEFAULT_INPUT, EST, SCENARIOS, SCENARIO_FROM_YEAR, YEARS, calcHome, needsFxReport, type Basis, type HomeInput, type OnceId, type Remit, type Scenario, type YearId } from "@/features/japan-home-cost/lib/calc";
import { REPAIR_GUIDE, SURVEY, type RepairBucket } from "@/features/japan-home-cost/lib/rates";
import StackBar, { type StackItem } from "./StackBar";
import TenYearChart from "./TenYearChart";
import NightlyChart from "./NightlyChart";
import { DEFAULT_HOTEL, DEFAULT_NIGHTS, NIGHTS_MAX, nightlyVerdict } from "@/features/japan-home-cost/lib/nightly";

// 日本買房・持有成本試算（2026-12-10）。全部在瀏覽器算，有改過的欄位寫進網址（可分享）；不存、不送出使用者輸入。
// 換台幣只打站上既有的 /api/jpy-rate（伺服器端 10 分鐘快取），只抓一次、不輪詢。
type Lang = "zh-Hant" | "en";

type NumKey = "price" | "area" | "builtYear" | "landValue" | "bldgValue" | "landArea" | "cityPlanRate" | "mgmt" | "repair" | "scrivener" | "otherOnce" | "otherYear" | "twFee" | "midFee" | "nights" | "hotel";
type BoolKey = "isNew" | "selfUse" | "agent" | "fireproof";
/** 網址參數名（短）；可以空白的欄位（評價額、管理費…）空白＝用估算 */
const Q: Record<NumKey | BoolKey | "repairBucket" | "scenario" | "remit", string> = {
  price: "p", area: "a", builtYear: "y", landValue: "lv", bldgValue: "bv", landArea: "la", cityPlanRate: "cp", mgmt: "m", repair: "r", scrivener: "s1", otherOnce: "o1", otherYear: "oy", twFee: "tf", midFee: "mf", nights: "nt", hotel: "hp",
  isNew: "new", selfUse: "self", agent: "ag", fireproof: "fp", repairBucket: "rb", scenario: "sc", remit: "rm",
};
const OPTIONAL: NumKey[] = ["landValue", "bldgValue", "landArea", "mgmt", "repair"];
const MAX: Record<NumKey, number> = { price: 9_999_999_999, area: 999, builtYear: 2035, landValue: 9_999_999_999, bldgValue: 9_999_999_999, landArea: 9_999, cityPlanRate: 0.3, mgmt: 999_999, repair: 999_999, scrivener: 99_999_999, otherOnce: 999_999_999, otherYear: 99_999_999, twFee: 9_999_999, midFee: 9_999_999, nights: NIGHTS_MAX, hotel: 99_999_999 };

/** 表單狀態：數字欄位存字串（讓使用者打到一半不被改掉）；cityPlanRate 存「%」 */
type Form = Record<NumKey, string> & Record<BoolKey, boolean> & { repairBucket: RepairBucket; scenario: Scenario; remit: Remit };

function defaults(): Form {
  const d = DEFAULT_INPUT;
  return {
    price: String(d.price), area: String(d.area), builtYear: String(d.builtYear), landValue: "", bldgValue: "", landArea: "", cityPlanRate: String(d.cityPlanRate * 100), mgmt: "", repair: "",
    scrivener: String(d.scrivener), otherOnce: String(d.otherOnce), otherYear: String(d.otherYear), twFee: String(d.twFee), midFee: String(d.midFee), nights: String(DEFAULT_NIGHTS), hotel: String(DEFAULT_HOTEL),
    isNew: d.isNew, selfUse: d.selfUse, agent: d.agent, fireproof: d.fireproof, repairBucket: d.repairBucket, scenario: d.scenario, remit: d.remit,
  };
}

const clean = (s: string) => s.replace(/[^\d.]/g, "").slice(0, 13);
/** 金額欄位（整數日圓／新台幣）：顯示加千分位，存的還是純數字字串 */
const MONEY: NumKey[] = ["price", "landValue", "bldgValue", "mgmt", "repair", "scrivener", "otherOnce", "otherYear", "twFee", "midFee", "hotel"];
const group = (s: string) => {
  const [int = "", ...dec] = s.split(".");
  return (int === "" ? "" : nf.format(Number(int))) + (dec.length ? `.${dec.join("")}` : "");
};
const toNum = (s: string, max: number) => {
  const v = parseFloat(s);
  return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
};

function toInput(f: Form): HomeInput {
  const n = (k: NumKey) => toNum(f[k], MAX[k]);
  const opt = (k: NumKey) => (f[k].trim() === "" ? null : n(k));
  const year = f.builtYear.trim() === "" ? DEFAULT_INPUT.builtYear : Math.max(1950, n("builtYear"));
  return {
    price: n("price"), area: n("area"), builtYear: year, isNew: f.isNew, selfUse: f.selfUse, agent: f.agent,
    landValue: opt("landValue"), bldgValue: opt("bldgValue"), landArea: opt("landArea"), cityPlanRate: n("cityPlanRate") / 100, fireproof: f.fireproof,
    mgmt: opt("mgmt"), repair: opt("repair"), repairBucket: f.repairBucket, scrivener: n("scrivener"), otherOnce: n("otherOnce"), otherYear: n("otherYear"),
    scenario: f.scenario, remit: f.remit, twFee: n("twFee"), midFee: n("midFee"),
  };
}

function fromParams(p: URLSearchParams): Form {
  const f = defaults();
  for (const k of Object.keys(MAX) as NumKey[]) {
    const v = p.get(Q[k]);
    if (v !== null) f[k] = clean(v);
  }
  for (const k of ["isNew", "selfUse", "agent", "fireproof"] as BoolKey[]) {
    const v = p.get(Q[k]);
    if (v === "1") f[k] = true;
    if (v === "0") f[k] = false;
  }
  const rb = p.get(Q.repairBucket);
  if (REPAIR_GUIDE.some((b) => b.id === rb)) f.repairBucket = rb as RepairBucket;
  const sc = p.get(Q.scenario);
  if (SCENARIOS.includes(sc as Scenario)) f.scenario = sc as Scenario;
  const rm = p.get(Q.remit);
  if (rm === "OUR" || rm === "SHA" || rm === "BEN") f.remit = rm;
  return f;
}

/** 只把跟預設不一樣的欄位寫進網址 */
function toQuery(f: Form): string {
  const d = defaults();
  const q = new URLSearchParams();
  for (const k of Object.keys(Q) as (keyof typeof Q)[]) {
    const v = f[k];
    if (v === d[k]) continue;
    q.set(Q[k], typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : location.pathname;
}

const TXT = {
  "zh-Hant": {
    price: "成交價（日圓）", area: "專有面積（㎡）", builtYear: "新築年（西元）",
    isNew: "新成屋（沒人住過、跟建商買）", selfUse: "自己住進去（在日本設住民票）", agent: "透過仲介買",
    advanced: "進階：評價額、管理費、匯款", advancedHint: "不知道就留白，會用估算並標出來",
    landValue: "土地評價額（持分，日圓）", bldgValue: "建物評價額（日圓）", landArea: "土地持分面積（㎡）", cityPlanRate: "都市計畫稅率（%）", fireproof: "3 層以上耐火建築（多數公寓）",
    mgmt: "管理費（日圓／月）", repair: "修繕積立金（日圓／月）", repairBucket: "建物規模（修繕積立金參考值用）",
    scrivener: "司法書士報酬等（一次，日圓）", otherOnce: "其他一次性（信託口座、納稅管理人…）", otherYear: "其他每年（火災保險、納稅管理人年費…）",
    remit: "匯款手續費負擔", twFee: "台灣端匯出手續費＋郵電（新台幣）", midFee: "中間行＋收款行扣費（日圓）",
    blankEst: "留白＝估算", valueHint: `寫在市役所的「評價證明書／公課證明書」上；留白時用 成交價 × ${EST.valueRatio * 100}%（土地 ${EST.landShare * 100}%、建物 ${100 - EST.landShare * 100}%）估算，沒有官方比例`,
    mgmtHint: `留白＝全國平均每戶 ${SURVEY.mgmtPerUnit.toLocaleString("en-US")} 日圓（國交省 2023 年度調查，不分面積）`,
    repairHint: (v: number) => `留白＝國交省指引的平均 ${v} 日圓／㎡・月 × 面積`,
    scrivenerHint: "沒有法定價，請填估價單上的金額",
    once: "交屋前，除了房價還要準備", year: "之後每年", ten: "10 年持有成本",
    headline: (once: string, pct: string, year: string, month: string) => `交屋前除了房價，還要準備約 ${once}（房價的 ${pct}）；之後每年約 ${year}（每月約 ${month}）。`,
    ofPrice: "占房價", total: "合計", twd: (v: string) => `約新台幣 ${v}`,
    basis: { law: "法定", est: "估算", input: "你填的" } as Record<Basis, string>,
    onceItems: {
      broker: ["仲介手續費（上限，含稅）", "價格分段 5.5%／4.4%／3.3%；800 萬日圓以下特例上限 33 萬"],
      acqBldg: ["不動產取得稅・建物", "評價額 × 3%（住宅特例到 2027-03-31）；新成屋或自住中古可先扣控除額。交屋後幾個月才寄來"],
      acqLand: ["不動產取得稅・土地", "評價額 × 1/2 × 3%；住宅符合條件時再減 4.5 萬起"],
      regBldg: ["登錄免許稅・建物", "移轉 2%（自住、50㎡ 以上 0.3%）；新成屋是保存 0.4%（自住 0.15%）"],
      regLand: ["登錄免許稅・土地", "評價額 × 1.5%（到 2029-03-31）"],
      stamp: ["印紙稅（自己那份契約書）", "1,000 萬～5,000 萬日圓 1 萬（減輕到 2027-03-31）"],
      scrivener: ["司法書士報酬等", "沒有法定價"],
      otherOnce: ["其他一次性", "你填的"],
    } as Record<OnceId, [string, string]>,
    yearItems: {
      fixedBldg: ["固定資產稅・建物", "評價額 × 1.4%"], fixedLand: ["固定資產稅・土地", "評價額 × 1/6 × 1.4%（小規模住宅用地）"],
      cityBldg: ["都市計畫稅・建物", "評價額 × 稅率（上限 0.3%）"], cityLand: ["都市計畫稅・土地", "評價額 × 1/3 × 稅率"],
      mgmt: ["管理費", "× 12 個月"], repair: ["修繕積立金", "× 12 個月（第 1 年）"], otherYear: ["其他每年", "你填的"],
    } as Record<YearId, [string, string]>,
    scenario: "修繕積立金情境", scenarios: { flat: "不漲", mild: "溫和（+30%）", double: "2 倍" } as Record<Scenario, string>,
    scenarioNote: `第 ${SCENARIO_FROM_YEAR} 年起修繕積立金乘上倍數（假設，不是預測）；稅金假設評價額不變。`,
    tenSum: (v: string, s: string) => `10 年合計約 ${v}（${s}）`,
    yearPick: "看第幾年", yearLabel: (n: number) => `第 ${n} 年`,
    yearDetail: (tax: string, fees: string, other: string, total: string, cum: string) => `稅金 ${tax}＋管理費・修繕積立金 ${fees}${other}＝${total}，累計 ${cum}`,
    otherPart: (v: string) => `＋其他 ${v}`,
    table: "逐年明細表", th: ["年", "稅金", "管理＋修繕", "其他", "合計", "累計"],
    remitHead: "匯款", rate: (r: string) => `匯率：臺灣銀行即期賣出 1 日圓 ＝ ${r} 新台幣（站上快取，可能比櫃台晚幾分鐘）`, rateLoading: "匯率載入中…", rateFail: "匯率暫時讀不到，先只顯示日圓",
    remits: { OUR: "OUR（你全付，對方收全額）", SHA: "SHA（台灣端你付，中間行從匯款扣）", BEN: "BEN（全部從匯款扣）" } as Record<Remit, string>,
    send: (jpy: string, twd: string) => `匯出金額要填 ${jpy}${twd}`, payTw: (v: string) => `，另付台灣端手續費 NT$${v}`,
    report: "超過新台幣 50 萬：要填「外匯收支或交易申報書」；單筆 50 萬美元以上還要附合約給銀行確認。",
    estNote: "有「估算」的項目用了假設值，拿到評價證明書或估價單後填進進階欄位就會改成實際算法。",
    newHalf: (years: string) => `新築減額：第 ${years} 年建物固定資產稅減半（120㎡ 部分）。`,
    lowPrice: "800 萬日圓以下用「低廉な空家等」特例：上限 33 萬日圓（含稅），可能比一般公式高。",
    reset: "改回預設值", empty: "填成交價與面積就會開始算",
    barLabel: "交屋前要準備（日圓）", barYear: (v: string) => `每年 ${v}`, barGo: "看明細", sr: (once: string, year: string) => `交屋前約 ${once}，每年約 ${year}`,
    axis: (v: number) => `${Math.round(v / 10_000).toLocaleString("en-US")}萬`,
    nightHead: "換算每晚成本", nightIntro: "房子一年只住幾晚的話，每晚等於花多少？跟住飯店比比看。只算每年持有成本（稅金、管理費、修繕積立金），不含房貸利息、水電、折舊。",
    nights: "一年住幾晚", hotel: "飯店一晚價格（日圓）", hotelHint: "假設值，請改成你的（範例：福岡商務飯店約 1 萬日圓）", nightsSlider: "一年住幾晚（滑桿）",
    nightPer: "每晚等效成本", nightUnit: (n: number) => `${n.toLocaleString("en-US")} 晚`,
    verdict: {
      noHotel: () => "填入飯店一晚價格，就能比較哪個划算。",
      noNights: (y: string) => `一晚都不住，年持有成本 ${y} 照繳；每晚成本要住 1 晚以上才算得出來。`,
      never: (n: number, y: string, h: string) => `飯店一晚 ${h} 的話，一年住滿 ${n} 晚也不會比飯店划算（年持有成本 ${y}）。`,
      pricier: (n: number, per: string, h: string, diff: string, be: number) => `一年住 ${n} 晚，每晚等效 ${per}，比飯店（${h}）貴 ${diff}；住超過 ${be} 晚才比飯店划算。`,
      cheaper: (n: number, per: string, h: string, diff: string, be: number) => `一年住 ${n} 晚，每晚等效 ${per}，比飯店（${h}）省 ${diff}；住超過 ${be} 晚就比飯店划算。`,
    },
    chartTitle: (y: string) => `每晚等效成本曲線：年持有成本 ${y} 除以住的晚數，跟飯店一晚價格比較`, hotelLine: (h: string) => `飯店 ${h}`, youDot: (n: number) => `你：${n} 晚`,
    breakAt: (n: number) => `住超過 ${n} 晚`, axisNights: (n: number) => `${n} 晚`, axisYen: (v: number) => (v >= 10_000 ? `${+(v / 10_000).toFixed(2)}萬` : String(Math.round(v))),
    nightNote: "假設試算：年持有成本用上面算出來的第 1 年；實際每晚成本還會受房貸、空屋期間、匯率影響。",
  },
  en: {
    price: "Price (yen)", area: "Floor area of the unit (m²)", builtYear: "Year built",
    isNew: "Brand new (never lived in, bought from the developer)", selfUse: "I will live there (registered as a resident in Japan)", agent: "Bought through an agent",
    advanced: "Advanced: assessed values, fees, wiring", advancedHint: "Leave blank if unknown; an estimate is used and marked",
    landValue: "Assessed value of land share (yen)", bldgValue: "Assessed value of building (yen)", landArea: "Land share area (m²)", cityPlanRate: "City planning tax rate (%)", fireproof: "Fire-resistant, 3+ floors (most condos)",
    mgmt: "Management fee (yen / month)", repair: "Repair reserve (yen / month)", repairBucket: "Building size (for the repair benchmark)",
    scrivener: "Judicial scrivener's fee etc. (once, yen)", otherOnce: "Other one-off costs (escrow, tax agent…)", otherYear: "Other yearly costs (fire insurance, tax agent…)",
    remit: "Who pays the wire fees", twFee: "Taiwan bank's sending fee + cable (NT$)", midFee: "Intermediary + receiving bank deductions (yen)",
    blankEst: "blank = estimate", valueHint: `Shown on the city's assessment certificate. When blank, the tool assumes price x ${EST.valueRatio * 100}% (land ${EST.landShare * 100}%, building ${100 - EST.landShare * 100}%); there is no official ratio`,
    mgmtHint: `Blank = national average of ${SURVEY.mgmtPerUnit.toLocaleString("en-US")} yen per unit (MLIT 2023 survey, any size)`,
    repairHint: (v: number) => `Blank = MLIT guideline average of ${v} yen per m² per month x floor area`,
    scrivenerHint: "No legal price; use the figure on your quote",
    once: "Cash needed at closing, on top of the price", year: "Every year after that", ten: "10-year holding cost",
    headline: (once: string, pct: string, year: string, month: string) => `On top of the price you need about ${once} at closing (${pct} of the price), then about ${year} a year (${month} a month).`,
    ofPrice: "of price", total: "Total", twd: (v: string) => `about NT$${v}`,
    basis: { law: "statutory", est: "estimate", input: "your entry" } as Record<Basis, string>,
    onceItems: {
      broker: ["Agent fee (cap, incl. tax)", "Price bands at 5.5% / 4.4% / 3.3%; special cap of 330,000 yen at 8 million yen or less"],
      acqBldg: ["Acquisition tax: building", "Assessed value x 3% (housing rate until 31 Mar 2027), after the deduction for new or owner-occupied used homes. Billed months after closing"],
      acqLand: ["Acquisition tax: land", "Assessed value x 1/2 x 3%, less at least 45,000 yen when the home qualifies"],
      regBldg: ["Registration tax: building", "Transfer 2% (0.3% if owner-occupied and 50 m² or more); a new home is first registration at 0.4% (0.15% owner-occupied)"],
      regLand: ["Registration tax: land", "Assessed value x 1.5% (until 31 Mar 2029)"],
      stamp: ["Stamp tax (your copy of the contract)", "10,000 yen for 10 to 50 million yen (reduced rate until 31 Mar 2027)"],
      scrivener: ["Judicial scrivener's fee etc.", "No legal price"],
      otherOnce: ["Other one-off costs", "Your entry"],
    } as Record<OnceId, [string, string]>,
    yearItems: {
      fixedBldg: ["Fixed asset tax: building", "Assessed value x 1.4%"], fixedLand: ["Fixed asset tax: land", "Assessed value x 1/6 x 1.4% (small residential land)"],
      cityBldg: ["City planning tax: building", "Assessed value x rate (max 0.3%)"], cityLand: ["City planning tax: land", "Assessed value x 1/3 x rate"],
      mgmt: ["Management fee", "x 12 months"], repair: ["Repair reserve", "x 12 months (year 1)"], otherYear: ["Other yearly costs", "Your entry"],
    } as Record<YearId, [string, string]>,
    scenario: "Repair reserve scenario", scenarios: { flat: "No rise", mild: "Moderate (+30%)", double: "Double" } as Record<Scenario, string>,
    scenarioNote: `From year ${SCENARIO_FROM_YEAR} the repair reserve is multiplied (an assumption, not a forecast); taxes assume the assessed value stays the same.`,
    tenSum: (v: string, s: string) => `About ${v} over 10 years (${s})`,
    yearPick: "Pick a year", yearLabel: (n: number) => `Year ${n}`,
    yearDetail: (tax: string, fees: string, other: string, total: string, cum: string) => `Taxes ${tax} + management and repair ${fees}${other} = ${total}; running total ${cum}`,
    otherPart: (v: string) => ` + other ${v}`,
    table: "Year-by-year table", th: ["Year", "Taxes", "Mgmt + repair", "Other", "Total", "Running total"],
    remitHead: "Wiring the money", rate: (r: string) => `Rate: Bank of Taiwan spot selling, 1 yen = NT$${r} (cached on this site, may lag the counter by a few minutes)`, rateLoading: "Loading the exchange rate…", rateFail: "The exchange rate is unavailable right now; showing yen only",
    remits: { OUR: "OUR (you pay all, seller gets the full amount)", SHA: "SHA (you pay Taiwan side, others deducted)", BEN: "BEN (all fees deducted from the transfer)" } as Record<Remit, string>,
    send: (jpy: string, twd: string) => `Send ${jpy}${twd}`, payTw: (v: string) => `, plus NT$${v} in fees paid in Taiwan`,
    report: "Over NT$500,000: a foreign exchange report form is required; a single transfer of US$500,000 or more also needs the contract checked by the bank.",
    estNote: "Items marked estimate use assumptions; enter the figures from your assessment certificate or quote in the advanced fields to replace them.",
    newHalf: (years: string) => `New-home reduction: the building's fixed asset tax is halved (up to 120 m²) in year ${years}.`,
    lowPrice: "At 8 million yen or less the special rule for low-priced properties applies: the cap is 330,000 yen including tax, which can be above the normal formula.",
    reset: "Reset to defaults", empty: "Enter a price and floor area to start",
    barLabel: "Needed at closing (yen)", barYear: (v: string) => `${v} / yr`, barGo: "See details", sr: (once: string, year: string) => `About ${once} at closing, about ${year} a year`,
    axis: (v: number) => `¥${(v / 1_000_000).toFixed(1)}M`,
    nightHead: "Cost per night", nightIntro: "If you only stay a few nights a year, what does each night cost? Compare it with a hotel. Only yearly holding costs (taxes, management fee, repair reserve); no mortgage interest, utilities or depreciation.",
    nights: "Nights stayed per year", hotel: "Hotel price per night (yen)", hotelHint: "An assumption, change it to yours (example: about 10,000 yen for a business hotel in Fukuoka)", nightsSlider: "Nights stayed per year (slider)",
    nightPer: "Equivalent cost per night", nightUnit: (n: number) => `${n.toLocaleString("en-US")} nights`,
    verdict: {
      noHotel: () => "Enter a hotel price per night to compare.",
      noNights: (y: string) => `With no nights stayed you still pay ${y} a year; a per-night cost needs at least 1 night.`,
      never: (n: number, y: string, h: string) => `At ${h} a night, even ${n} nights a year would not beat the hotel (yearly holding cost ${y}).`,
      pricier: (n: number, per: string, h: string, diff: string, be: number) => `Staying ${n} nights a year costs ${per} a night, ${diff} more than the hotel (${h}); you beat the hotel after more than ${be} nights.`,
      cheaper: (n: number, per: string, h: string, diff: string, be: number) => `Staying ${n} nights a year costs ${per} a night, ${diff} less than the hotel (${h}); you beat the hotel after more than ${be} nights.`,
    },
    chartTitle: (y: string) => `Cost per night: yearly holding cost ${y} divided by nights stayed, against the hotel price`, hotelLine: (h: string) => `Hotel ${h}`, youDot: (n: number) => `You: ${n}`,
    breakAt: (n: number) => `Over ${n} nights`, axisNights: (n: number) => `${n}`, axisYen: (v: number) => (v >= 1_000 ? `¥${+(v / 1_000).toFixed(2)}k` : `¥${Math.round(v)}`),
    nightNote: "An assumption-based estimate: yearly holding cost is year 1 from above; real cost per night also depends on the mortgage, vacancy and exchange rates.",
  },
};

// 每一項的來源標籤（法定／估算／你填的）：只是說明，不能點（2026-12-13 模式 3：原本「估算」是 accent 框，像一顆按鈕）。
// 不用框線、不用 accent：淡底色小字，估算用正文色比其他兩種醒目一點
function BasisTag({ basis, label }: { basis: Basis; label: string }) {
  return <span className={`ml-2 inline-block rounded-sm bg-(--surface) px-1.5 text-[11px] font-mono ${basis === "est" ? "text-(--text)" : "text-(--muted)"}`}>{label}</span>;
}

const field = "scroll-mb-24 w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[13px] text-(--muted) font-mono leading-snug";
const chip = "min-h-11 px-3 text-sm border rounded-sm transition-colors";

/** 1 日圓幾新台幣：臺灣銀行即期賣出（電匯用的價），沒有就用走勢最後一筆 */
function RateLoader({ onRate }: { onRate: (r: number | "error") => void }) {
  const data = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  const report = useEffectEvent(onRate);
  useEffect(() => {
    if (data === null) return;
    if (data === "error") return report("error");
    report(data.banks.find((b) => b.id === "bot")?.spotSell ?? data.trend.at(-1)?.rate ?? "error");
  }, [data]);
  return null;
}

export default function HomeCost({ locale = "zh-Hant" }: { locale?: Lang }) {
  const t = TXT[locale];
  const en = locale === "en";
  const params = useSearchParams();
  const [f, setF] = useState<Form>(() => fromParams(params));
  // 網址帶了進階欄位就先展開（只在第一次決定，之後清空欄位不會把它收起來）
  const [advOpen] = useState(() => OPTIONAL.some((k) => f[k] !== "") || params.has(Q.scrivener) || params.has(Q.remit));
  const [asOf] = useState(() => twYmd(Date.now()));
  const [rateState, setRateState] = useState<number | "error" | null>(null);
  const [pickOnce, setPickOnce] = useState<OnceId | null>(null);
  const [hoverOnce, setHoverOnce] = useState<OnceId | null>(null);
  const [year, setYear] = useState(YEARS);
  const rate = typeof rateState === "number" ? rateState : null;

  const update = (next: Form) => {
    setF(next);
    history.replaceState(null, "", toQuery(next));
  };
  const setNum = (k: NumKey, v: string) => update({ ...f, [k]: clean(v) });

  const input = toInput(f);
  const ready = input.price > 0 && input.area > 0;
  const r = calcHome(input, asOf, rate);
  const yen = (n: number) => `¥${Math.round(n).toLocaleString("en-US")}`;
  const twd = (n: number) => Math.round(n * (rate ?? 0)).toLocaleString("en-US");
  const pct = (n: number) => (input.price > 0 ? `${((n / input.price) * 100).toFixed(2)}%` : "—");
  const twdLine = (n: number) => (!rate ? "" : en ? ` (${t.twd(twd(n))})` : `（${t.twd(twd(n))}）`);

  // 金額欄加千分位：顯示用格式化字串、存純數字；改完用「游標前有幾個數字」把游標放回原處，打字中間插入不會跳到最後
  const caret = useRef<{ el: HTMLInputElement; pos: number } | null>(null);
  useEffect(() => {
    const c = caret.current;
    if (c && document.activeElement === c.el) c.el.setSelectionRange(c.pos, c.pos);
    caret.current = null;
  });
  const onMoney = (k: NumKey, el: HTMLInputElement) => {
    const before = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/[^\d.]/g, "").length;
    const raw = clean(el.value);
    const shown = group(raw);
    let pos = 0;
    for (let seen = 0; pos < shown.length && seen < before; pos++) if (/[\d.]/.test(shown[pos]!)) seen++;
    caret.current = { el, pos };
    setNum(k, raw);
  };
  const numField = (k: NumKey, hint?: string, placeholder?: string) => {
    const money = MONEY.includes(k);
    return (
      <label key={k} className={lbl}>
        <span className="min-h-[2.6em]">{t[k]}</span>
        <input
          inputMode="decimal"
          name={k}
          value={money ? group(f[k]) : f[k]}
          placeholder={placeholder}
          onChange={(e) => (money ? onMoney(k, e.target) : setNum(k, e.target.value))}
          className={field}
          aria-describedby={hint ? `hc-${k}-hint` : undefined}
        />
        {hint && (
          <span id={`hc-${k}-hint`} className="text-xs font-sans font-light text-(--muted)">
            {hint}
          </span>
        )}
      </label>
    );
  };
  const check = (k: BoolKey) => (
    <label key={k} className="flex min-h-11 items-center gap-3 text-sm text-(--text)">
      <input type="checkbox" name={k} checked={f[k]} onChange={(e) => update({ ...f, [k]: e.target.checked })} className="size-5 accent-(--accent)" />
      {t[k]}
    </label>
  );

  const onceItems: StackItem[] = r.once.filter((l) => l.amount > 0).map((l) => ({ id: l.id, label: t.onceItems[l.id][0], amount: l.amount }));
  const yearItems: StackItem[] = r.year.filter((l) => l.amount > 0).map((l) => ({ id: l.id, label: t.yearItems[l.id][0], amount: l.amount }));
  const row = r.rows[year - 1];
  const nightsN = Math.floor(toNum(f.nights, NIGHTS_MAX));
  const hotelN = toNum(f.hotel, MAX.hotel);
  const verdict = nightlyVerdict(r.yearTotal, nightsN, hotelN);
  const nightText = (() => {
    const v = t.verdict;
    switch (verdict.kind) {
      case "noHotel": return v.noHotel();
      case "noNights": return v.noNights(yen(r.yearTotal));
      case "never": return v.never(NIGHTS_MAX, yen(r.yearTotal), yen(hotelN));
      case "pricier": return v.pricier(nightsN, yen(verdict.per), yen(hotelN), yen(verdict.diff), verdict.breakEven);
      case "cheaper": return v.cheaper(nightsN, yen(verdict.per), yen(hotelN), yen(verdict.diff), verdict.breakEven);
    }
  })();
  const perVal = "per" in verdict ? verdict.per : nightsN > 0 ? r.yearTotal / nightsN : null;
  const halfYears = r.notes.newHalfYears;
  const repairHintV = REPAIR_GUIDE.find((b) => b.id === f.repairBucket)?.avg ?? 0;

  return (
    <div className="space-y-12">
      {rate === null && rateState !== "error" && ready && <RateLoader onRate={setRateState} />}
      {/* 輸入 */}
      <section aria-labelledby="hc-input" className="space-y-6">
        <h2 id="hc-input" className="sr-only">
          {en ? "Your property" : "物件條件"}
        </h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {numField("price")}
          {numField("area")}
          {numField("builtYear")}
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-8">
          {check("isNew")}
          {check("selfUse")}
          {check("agent")}
        </div>
        <details className="group border-y border-(--border)" open={advOpen || undefined}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-sm text-(--text)">{t.advanced}</span>
              <span className="mt-1 block text-xs font-light text-(--muted)">{t.advancedHint}</span>
            </span>
            <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="space-y-6 pb-8 pt-2">
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {numField("landValue", undefined, t.blankEst)}
              {numField("bldgValue", undefined, t.blankEst)}
              {numField("landArea", undefined, t.blankEst)}
            </div>
            <p className="-mt-3 text-xs font-light text-(--muted)">{t.valueHint}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {numField("cityPlanRate")}
              {numField("mgmt", t.mgmtHint, t.blankEst)}
              {numField("repair", t.repairHint(repairHintV), t.blankEst)}
            </div>
            <label className={lbl}>
              {t.repairBucket}
              <select name="repairBucket" value={f.repairBucket} onChange={(e) => update({ ...f, repairBucket: e.target.value as RepairBucket })} className={`${field} font-sans`}>
                {REPAIR_GUIDE.map((b) => (
                  <option key={b.id} value={b.id}>
                    {en ? `${b.en} (${b.avg})` : `${b.zh}（${b.avg}）`}
                  </option>
                ))}
              </select>
            </label>
            {check("fireproof")}
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {numField("scrivener", t.scrivenerHint)}
              {numField("otherOnce")}
              {numField("otherYear")}
            </div>
            <fieldset className="space-y-2">
              <legend className="text-[13px] text-(--muted) font-mono">{t.remit}</legend>
              <div className="flex flex-col gap-1">
                {(["OUR", "SHA", "BEN"] as Remit[]).map((m) => (
                  <label key={m} className="flex min-h-11 items-center gap-3 text-sm text-(--text)">
                    <input type="radio" name="remit" value={m} checked={f.remit === m} onChange={() => update({ ...f, remit: m })} className="size-5 accent-(--accent)" />
                    {t.remits[m]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              {numField("twFee")}
              {numField("midFee")}
            </div>
          </div>
        </details>
        <button type="button" data-testid="hc-reset" onClick={() => update(defaults())} className="min-h-11 px-4 text-sm border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors">
          {t.reset}
        </button>
      </section>

      {!ready ? (
        <p className="text-(--muted)">{t.empty}</p>
      ) : (
        <>
          {/* 一句話結論 */}
          <p id="hc-detail" data-testid="hc-headline" aria-live="polite" className="scroll-mt-20 font-serif text-xl leading-relaxed text-(--text) sm:text-2xl">
            {t.headline(yen(r.onceTotal), pct(r.onceTotal), yen(r.yearTotal), yen(r.yearTotal / 12))}
          </p>

          {/* 一次性 */}
          <section aria-labelledby="hc-once" className="space-y-4">
            <h2 id="hc-once" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
              {t.once}
            </h2>
            <p className="font-mono text-2xl text-(--text)">
              {yen(r.onceTotal)}
              <span className="ml-2 text-sm text-(--muted)">{twdLine(r.onceTotal)}</span>
            </p>
            <StackBar items={onceItems} active={pickOnce ?? hoverOnce} label={t.once} />
            <ul className="divide-y divide-(--border) border-y border-(--border)" data-testid="hc-once-list">
              {r.once.map((l) => {
                const open = pickOnce === l.id;
                return (
                  <li key={l.id} className={`transition-colors ${open ? "bg-(--accent-light)" : ""}`}>
                    {/* 真的展開鈕：點一下展開說明（再點收起），右邊 + 轉成 ×；滑鼠移過只讓上面的長條亮那一段，不展開（手機點一下會先觸發 hover，不能拿 hover 當展開） */}
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`hc-once-note-${l.id}`}
                      onClick={() => setPickOnce(open ? null : l.id)}
                      onPointerEnter={(e) => e.pointerType === "mouse" && setHoverOnce(l.id)}
                      onPointerLeave={() => setHoverOnce(null)}
                      className="flex min-h-11 w-full items-center gap-3 py-3 text-left"
                    >
                      <span className={`min-w-0 flex-1 text-sm ${l.amount === 0 ? "text-(--muted)" : "text-(--text)"}`}>
                        {t.onceItems[l.id][0]}
                        <BasisTag basis={l.basis} label={t.basis[l.basis]} />
                      </span>
                      <span className={`shrink-0 text-right font-mono text-sm ${l.amount === 0 ? "text-(--muted)" : "text-(--text)"}`}>
                        {yen(l.amount)}
                        <span className="ml-2 text-xs text-(--muted)">{pct(l.amount)}</span>
                      </span>
                      <span aria-hidden className={`w-4 shrink-0 text-center font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) ${open ? "rotate-45" : ""}`}>
                        +
                      </span>
                    </button>
                    <Collapse open={open}>
                      <p id={`hc-once-note-${l.id}`} className="pb-3 text-xs font-light text-(--muted)">
                        {t.onceItems[l.id][1]}
                      </p>
                    </Collapse>
                  </li>
                );
              })}
            </ul>
            {r.notes.brokerLowPrice && <p className="text-xs font-light text-(--muted)">{t.lowPrice}</p>}
          </section>

          {/* 每年 */}
          <section aria-labelledby="hc-year" className="space-y-4">
            <h2 id="hc-year" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
              {t.year}
            </h2>
            <p className="font-mono text-2xl text-(--text)">
              {yen(r.yearTotal)}
              <span className="ml-2 text-sm text-(--muted)">{twdLine(r.yearTotal)}</span>
            </p>
            <StackBar items={yearItems} active={null} label={t.year} />
            <ul className="divide-y divide-(--border) border-y border-(--border)">
              {r.year.map((l) => (
                <li key={l.id} className="grid grid-cols-[1fr_auto] gap-x-4 py-3">
                  <span className="text-sm text-(--text)">
                    {t.yearItems[l.id][0]}
                    <BasisTag basis={l.basis} label={t.basis[l.basis]} />
                    <span className="block text-xs font-light text-(--muted)">{t.yearItems[l.id][1]}</span>
                  </span>
                  <span className="text-right font-mono text-sm text-(--text)">{yen(l.amount)}</span>
                </li>
              ))}
            </ul>
            {halfYears.length > 0 && <p className="text-xs font-light text-(--muted)">{t.newHalf(halfYears.join(en ? ", " : "、"))}</p>}
          </section>

          {/* 換算每晚成本（假設試算）：輸入、結論、圖緊貼在一起，改晚數或飯店價時結論就在眼前 */}
          <section aria-labelledby="hc-night" className="space-y-4">
            <h2 id="hc-night" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
              {t.nightHead}
            </h2>
            <p className="text-sm font-light text-(--muted)">{t.nightIntro}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {numField("nights")}
              {numField("hotel", t.hotelHint)}
            </div>
            <input type="range" aria-label={t.nightsSlider} min={0} max={NIGHTS_MAX} step={1} value={nightsN} onChange={(e) => update({ ...f, nights: e.target.value })} className="w-full min-h-11 accent-(--accent)" data-testid="hc-nights-slider" />
            <p className="font-mono text-2xl text-(--text)" data-testid="hc-night-per">
              {perVal === null ? "—" : yen(perVal)}
              <span className="ml-2 text-sm text-(--muted)">
                {perVal === null ? "" : `／${en ? "night" : "晚"}`}
                {perVal === null ? "" : twdLine(perVal)}
              </span>
            </p>
            <p data-testid="hc-night-verdict" aria-live="polite" className="font-serif text-lg leading-relaxed text-(--text)">
              {nightText}
            </p>
            <NightlyChart
              yearCost={r.yearTotal}
              nights={nightsN}
              hotel={hotelN}
              breakEven={"breakEven" in verdict ? verdict.breakEven : null}
              title={t.chartTitle(yen(r.yearTotal))}
              hotelLabel={t.hotelLine(yen(hotelN))}
              youLabel={t.youDot(nightsN)}
              breakLabel={t.breakAt}
              axisY={t.axisYen}
              axisX={t.axisNights}
            />
            <p className="text-xs font-light text-(--muted)">{t.nightNote}</p>
          </section>

          {/* 10 年 */}
          <section aria-labelledby="hc-ten" className="space-y-4">
            <h2 id="hc-ten" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
              {t.ten}
            </h2>
            <div role="group" aria-label={t.scenario} className="flex flex-wrap gap-2">
              {SCENARIOS.map((s) => (
                <button key={s} type="button" aria-pressed={f.scenario === s} onClick={() => update({ ...f, scenario: s })} className={`${chip} ${f.scenario === s ? "border-(--accent) text-(--accent) bg-(--accent-light)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}>
                  {t.scenarios[s]}
                </button>
              ))}
            </div>
            <p className="font-mono text-lg text-(--text)" data-testid="hc-ten-total">
              {t.tenSum(yen(r.rows.at(-1)!.cumulative), t.scenarios[f.scenario])}
            </p>
            <TenYearChart data={r.cumulative} active={f.scenario} year={year} labels={t.scenarios} title={t.ten} yearLabel={t.yearLabel} axis={t.axis} />
            <label className="flex flex-col gap-2 text-[13px] text-(--muted) font-mono">
              <span>
                {t.yearPick}
                {en ? ": " : "："}
                {t.yearLabel(year)}
              </span>
              <input type="range" min={1} max={YEARS} step={1} value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-full min-h-11 accent-(--accent)" />
            </label>
            {row && <p className="text-sm font-light text-(--text)">{t.yearDetail(yen(row.tax), yen(row.fees), row.other ? t.otherPart(yen(row.other)) : "", yen(row.total), yen(row.cumulative))}</p>}
            <p className="text-xs font-light text-(--muted)">{t.scenarioNote}</p>
            <details className="border-y border-(--border)">
              <summary className="min-h-11 cursor-pointer py-3 text-sm text-(--muted)">{t.table}</summary>
              <div className="overflow-x-auto pb-4">
                <table className="w-full text-right font-mono text-xs">
                  <thead>
                    <tr className="text-(--muted)">
                      {t.th.map((h) => (
                        <th key={h} scope="col" className="py-2 pl-3 font-normal first:pl-0 first:text-left">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map((y) => (
                      <tr key={y.n} className="border-t border-(--border)">
                        <th scope="row" className="py-2 text-left font-normal">
                          {y.n}
                        </th>
                        <td className="pl-3">{yen(y.tax)}</td>
                        <td className="pl-3">{yen(y.fees)}</td>
                        <td className="pl-3">{yen(y.other)}</td>
                        <td className="pl-3">{yen(y.total)}</td>
                        <td className="pl-3">{yen(y.cumulative)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          {/* 匯款 */}
          <section aria-labelledby="hc-remit" className="space-y-3">
            <h2 id="hc-remit" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
              {t.remitHead}
            </h2>
            <p className="text-sm text-(--text)" data-testid="hc-remit">
              {t.send(yen(r.remit.sendJpy), twdLine(r.remit.sendJpy))}
              {r.remit.payTwd > 0 ? t.payTw(Math.round(r.remit.payTwd).toLocaleString("en-US")) : ""}
            </p>
            {rate && needsFxReport(r.remit.sendJpy * rate) && <p className="text-sm font-light text-(--text)">{t.report}</p>}
            <p className="text-xs font-light text-(--muted)">{rate ? t.rate(rate.toFixed(4)) : rateState === "error" ? t.rateFail : t.rateLoading}</p>
          </section>
          {(r.notes.valueEstimated || r.notes.mgmtEstimated || r.notes.repairEstimated) && <p className="text-xs font-light text-(--muted)">{t.estNote}</p>}
          {/* 手機：輸入欄把首屏填滿、結論在下面，改欄位看不到變化 → 結論還沒進畫面時底部浮一條合計 */}
          <FloatingTotal name="hc" detailId="hc-detail" label={t.barLabel} value={yen(r.onceTotal)} sub={t.barYear(yen(r.yearTotal))} spoken={t.sr(yen(r.onceTotal), yen(r.yearTotal))} go={t.barGo} />
        </>
      )}
    </div>
  );
}

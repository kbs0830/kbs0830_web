import data from "../data/fares.json";

// 高鐵票價（2026-12-09，日文版 /ja/tools/thsr 的運賃表）。資料由 scripts/build-thsr-fares.mjs 從 TDX「高鐵起訖站間票價」產生一次存成 JSON，
// 網站執行時不打 TDX（不吃全站每分鐘 5 次的額度）。票價調整時重跑那支腳本。
// 查證：台北→各站 ×65％、南港／台北→左營 ×65／80／90％，跟高鐵官網早鳥優惠票價表（2026-12-09 看）逐格一致。

/** 站序 0=南港 … 11=左營（跟 timetable.json 一樣）。日文寫法：左營→左営、臺→台 */
export const FARE_STATIONS_JA = ["南港", "台北", "板橋", "桃園", "新竹", "苗栗", "台中", "彰化", "雲林", "嘉義", "台南", "左営"] as const;

export type FareClass = "standard" | "nonReserved" | "business";

export const FARE_SOURCE = data.source;
/** TDX 資料的更新日（YYYY-MM-DD） */
export const FARE_UPDATED = data.updated;

/** 成人單程票價（新台幣）；同一站回 null */
export function fare(cls: FareClass, from: number, to: number): number | null {
  if (from === to) return null;
  const v = data[cls][from]?.[to];
  return typeof v === "number" && v > 0 ? v : null;
}

/** 早割（早鳥）：標準車廂對號座 × 折數，未滿 5 元捨去（跟官網早鳥票價表對過，見檔頭） */
export const EARLY_BIRD_RATES = [0.65, 0.8, 0.9] as const;
export const earlyBird = (standard: number, rate: number) => Math.floor((standard * rate) / 5) * 5;

/** 訪台外國旅客的高鐵周遊券（官網 pass.thsrc.com.tw，2026-12-09 看）：成人價 */
export const PASS = { threeDay: 2200, flexTwoDay: 2500 } as const;
export const PASS_URL = "https://pass.thsrc.com.tw/oatsb2c/home.do?G=3";

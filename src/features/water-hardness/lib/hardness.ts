import raw from "../data/hardness.json";
import { countyLabel, NO_LABEL } from "@/features/election-map/lib/model";
import { NO_DATA_FILL } from "@/features/election-map/lib/palette";
import type { CountyGeo, TownGeo, ViewBox } from "@/features/election-map/lib/types";

// 台灣自來水硬度地圖的資料與分類（2026-12-02）。資料檔由 scripts/gen-water-hardness.js 從政府開放資料產生。
// 純函式、沒有 React：分類、地圖每個單位的顏色與提示文字（輸出的形狀跟選舉地圖的 MapView 一樣，直接餵給 ElectionMap）。

/** 分類門檻出處：USGS Water Science School〈Hardness of Water〉（mg/L，以 CaCO3 計）。這是一般通用的分級，不是台灣法規。 */
export const CLASS_SOURCE = {
  label: "USGS Water Science School: Hardness of Water",
  url: "https://www.usgs.gov/special-topics/water-science-school/science/hardness-water",
};
/** 飲用水水質標準第 3 條：總硬度（以 CaCO3 計）最大限值 300 mg/L（全國法規資料庫，感官性狀）。環境部主管。 */
export const LIMIT_MG_L = 300;
export const LIMIT_SOURCE = { label: "飲用水水質標準（全國法規資料庫）", labelEn: "Drinking Water Quality Standards (Laws & Regulations Database of Taiwan)", url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=O0040019" };
export const WHO_SOURCE = {
  label: "WHO: Hardness in drinking-water (background document)",
  url: "https://cdn.who.int/media/docs/default-source/wash-documents/wash-chemicals/hardness-bd.pdf",
};

export type ClassId = "soft" | "moderate" | "hard" | "very-hard";
export interface HardClass {
  id: ClassId;
  /** 上界（含），mg/L */
  max: number;
  zh: string;
  en: string;
  /** 色階位置 0–1（單色、由淡到濃：色盲友善，也不靠顏色以外的資訊——旁邊都有文字） */
  k: number;
  /** 圖例上的範圍字 */
  range: string;
}
export const CLASSES: readonly HardClass[] = [
  { id: "soft", max: 60, zh: "軟水", en: "Soft", k: 0.12, range: "≤ 60" },
  { id: "moderate", max: 120, zh: "中等硬度", en: "Moderately hard", k: 0.42, range: "61–120" },
  { id: "hard", max: 180, zh: "硬水", en: "Hard", k: 0.72, range: "121–180" },
  { id: "very-hard", max: Infinity, zh: "很硬", en: "Very hard", k: 1, range: "> 180" },
];

/** 數值 → 分類：≤60 軟、≤120 中等、≤180 硬、其餘很硬（小數照數值比，60.4 算中等） */
export function classify(v: number): HardClass {
  return CLASSES.find((c) => v <= c.max) ?? CLASSES.at(-1)!;
}

type Rec = readonly [value: number, name: string];
interface Raw {
  generated: string;
  sourceUpdated: { taiwater: string; taipei: string };
  taipei: { plants: { name: string; value: number }[]; limit: number };
  towns: Record<string, Record<string, Rec>>;
}
export const DATA = raw as unknown as Raw;

/** 全台縣市（北到南、離島在後）。鍵跟底圖一致（用「台」不是「臺」） */
export const COUNTIES = ["台北市", "新北市", "基隆市", "桃園市", "新竹市", "新竹縣", "苗栗縣", "台中市", "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "台南市", "高雄市", "屏東縣", "宜蘭縣", "花蓮縣", "台東縣", "澎湖縣", "金門縣", "連江縣"] as const;

/**
 * 沒有鄉鎮數值的縣市有哪些行政區（B-25，2026-12-13）：搜尋「大安」時台北市大安區要列出來並說明沒資料，
 * 不然只會看到台中市大安區、以為台北沒這個區。只列整個縣市都沒有行政區數值的三個（台北市、金門縣、連江縣）；
 * 台水沒公布的個別鄉鎮不在這裡（底圖有、資料沒有的那些，畫面上是灰色）。
 */
export const NODATA_TOWNS: Record<string, readonly string[]> = {
  台北市: ["中正區", "大同區", "中山區", "松山區", "大安區", "萬華區", "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區"],
  金門縣: ["金城鎮", "金湖鎮", "金沙鎮", "金寧鄉", "烈嶼鄉", "烏坵鄉"],
  連江縣: ["南竿鄉", "北竿鄉", "莒光鄉", "東引鄉"],
};

export const COUNTY_EN: Record<string, string> = {
  台北市: "Taipei City", 新北市: "New Taipei City", 基隆市: "Keelung City", 桃園市: "Taoyuan City", 新竹市: "Hsinchu City", 新竹縣: "Hsinchu County", 苗栗縣: "Miaoli County", 台中市: "Taichung City", 彰化縣: "Changhua County", 南投縣: "Nantou County", 雲林縣: "Yunlin County", 嘉義市: "Chiayi City", 嘉義縣: "Chiayi County", 台南市: "Tainan City", 高雄市: "Kaohsiung City", 屏東縣: "Pingtung County", 宜蘭縣: "Yilan County", 花蓮縣: "Hualien County", 台東縣: "Taitung County", 澎湖縣: "Penghu County", 金門縣: "Kinmen County", 連江縣: "Lienchiang County",
};

export interface TownRow {
  /** 底圖鍵 */
  k: string;
  /** 政府資料裡的名稱（例：桃園區） */
  name: string;
  value: number;
}
/** 這個縣市有數值的鄉鎮，依數值由低到高（同值依名稱） */
export function townsOf(county: string, data: Raw = DATA): TownRow[] {
  return Object.entries(data.towns[county] ?? {})
    .map(([k, [value, name]]) => ({ k, name, value }))
    .toSorted((a, b) => a.value - b.value || a.name.localeCompare(b.name, "zh-Hant"));
}
/** 依名稱排序（下拉選單用） */
export const townsByName = (county: string, data: Raw = DATA): TownRow[] => townsOf(county, data).toSorted((a, b) => a.k.localeCompare(b.k, "zh-Hant"));

export const lookup = (county: string, k: string, data: Raw = DATA): TownRow | null => {
  const r = data.towns[county]?.[k];
  return r ? { k, name: r[1], value: r[0] } : null;
};

/** 縣市的最小與最大（沒有資料回 null） */
export function countyRange(county: string, data: Raw = DATA): { min: number; max: number; n: number } | null {
  const v = townsOf(county, data).map((t) => t.value);
  return v.length ? { min: Math.min(...v), max: Math.max(...v), n: v.length } : null;
}

export interface CountyStat {
  county: string;
  /** 有數值的鄉鎮數 */
  n: number;
  /** 各鄉鎮數值的簡單平均（每個鄉鎮算一筆，四捨五入到小數 1 位）。資料沒有供水人口或採樣筆數，所以不加權 */
  mean: number;
  median: number;
  min: number;
  max: number;
  minTown: string;
  maxTown: string;
  /** 平均值的分類 */
  cls: HardClass;
  /** 各分級的鄉鎮數（縣市平均會蓋住差異，這個把差異攤開） */
  byClass: Record<ClassId, number>;
  /** 鄉鎮橫跨的分級數（≥2 代表縣市平均不能代表每個鄉鎮） */
  spread: number;
}
const round1 = (x: number) => Math.round(x * 10) / 10;
/**
 * 縣市的代表值（2026-12-02，使用者：「先平均縣市、點進去才顯示區域」）。
 * 資料只有「鄉鎮 → 一個數值」，沒有供水人口、用戶數或採樣筆數，所以只能做簡單平均（每個鄉鎮同權），
 * 不是「住在這個縣市的人平均喝到的水」；同時回傳最小／最大／中位數與各分級鄉鎮數，頁面一併顯示。沒有鄉鎮資料的縣市回 null。
 */
export function countyStat(county: string, data: Raw = DATA): CountyStat | null {
  const rows = townsOf(county, data);
  if (!rows.length) return null;
  const v = rows.map((r) => r.value);
  const mean = round1(v.reduce((a, b) => a + b, 0) / v.length);
  const mid = Math.floor(v.length / 2);
  const median = round1(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2);
  const byClass: Record<ClassId, number> = { soft: 0, moderate: 0, hard: 0, "very-hard": 0 };
  for (const x of v) byClass[classify(x).id]++;
  return {
    county, n: v.length, mean, median, min: v[0], max: v.at(-1)!,
    minTown: rows[0].name, maxTown: rows.at(-1)!.name,
    cls: classify(mean), byClass, spread: Object.values(byClass).filter(Boolean).length,
  };
}

/** 全台有數值的鄉鎮數、最小最大 */
export function summary(data: Raw = DATA) {
  const v = Object.values(data.towns).flatMap((c) => Object.values(c).map((x) => x[0]));
  return { n: v.length, min: Math.min(...v), max: Math.max(...v), counties: Object.keys(data.towns).length };
}

// ── 地圖 ────────────────────────────────────────────────────────────────

export interface WaterUnit {
  /** "縣市/鄉鎮鍵" */
  k: string;
  name: string;
  d: string;
  a: [number, number];
  w: number | null;
  fill: string;
  weak: boolean;
  nodata: boolean;
  flip: false;
  nominal: false;
  tip: string;
  showLabel: boolean;
  label: string;
}
export interface WaterMapView {
  vb: ViewBox;
  units: WaterUnit[];
  nodata: number;
}

/** 所有縣市界框的聯集（全台地圖的視窗） */
export function unionViewBox(geo: TownGeo): ViewBox {
  const boxes = Object.values(geo.town).map((c) => c.vb);
  const x0 = Math.min(...boxes.map((b) => b[0]));
  const y0 = Math.min(...boxes.map((b) => b[1]));
  const x1 = Math.max(...boxes.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

/** 分級的顏色：強調色混 --surface，最淡一級也要跟「沒有資料」的灰、深色模式的底分得開（選舉地圖的 seqFill 最淡只有 8%，在深色模式幾乎看不出來） */
export const classFill = (c: HardClass): string => `color-mix(in srgb, var(--accent) ${Math.round(28 + 72 * c.k)}%, var(--surface))`;
export const fillFor = (v: number) => classFill(classify(v));

/**
 * 全台（county＝null）或單一縣市的鄉鎮地圖。沒有數值的單位畫成灰色，不內插、不猜。
 * 台北市：北水只公布淨水場數值、沒有行政區對照，所以 12 區都是「沒有資料」（頁面另外講清楚）。
 */
export function buildWaterMap(county: string | null, geo: TownGeo, locale: "zh-Hant" | "en" = "zh-Hant", data: Raw = DATA, nationalVb?: ViewBox): WaterMapView | null {
  const counties = county ? [county] : Object.keys(geo.town);
  if (county && !geo.town[county]) return null;
  const en = locale === "en";
  // 全台視窗：選舉地圖縣市界的視窗（本島＋澎湖）。鄉鎮界裡金門、連江、基隆的彭佳嶼是真實位置，聯集會把本島縮得很小；
  // 沒給就退回聯集。落在視窗外的離島在全台圖上看不到，用縣市選單或「小區塊」按鈕進去看。
  const vb = county ? geo.town[county].vb : (nationalVb ?? unionViewBox(geo));
  const units: WaterUnit[] = [];
  let nodata = 0;
  for (const c of counties) {
    const g = geo.town[c];
    for (const [k, t] of Object.entries(g.t)) {
      const rec = data.towns[c]?.[k];
      const name = rec?.[1] ?? t.n;
      const none = !rec;
      if (none) nodata++;
      const cls = rec ? classify(rec[0]) : null;
      const label = en ? `${COUNTY_EN[c] ?? c} ${name}` : `${c}${name}`;
      units.push({
        k: `${c}/${k}`,
        name,
        d: t.d,
        a: t.a,
        w: t.w,
        fill: rec && cls ? classFill(cls) : NO_DATA_FILL,
        weak: !!cls && cls.k < 0.5,
        nodata: none,
        flip: false,
        nominal: false,
        tip: rec && cls ? `${label}：${rec[0]} mg/L（${en ? cls.en : cls.zh}）` : `${label}：${en ? "no data" : "沒有資料"}`,
        showLabel: !!county && !none && t.w > vb[2] * 0.07,
        label: name,
      });
    }
  }
  return { vb, units, nodata };
}

/** 全台縣市地圖（預設畫面）：每個縣市一個單位，顏色＝鄉鎮簡單平均的分級；沒有鄉鎮數值的縣市（台北市、金門、連江）畫灰色但仍可點，點進去看原因 */
export function buildCountyMap(cg: CountyGeo, locale: "zh-Hant" | "en" = "zh-Hant", data: Raw = DATA): WaterMapView {
  const en = locale === "en";
  const units: WaterUnit[] = [];
  let nodata = 0;
  for (const [c, g] of Object.entries(cg.county)) {
    const st = countyStat(c, data);
    if (!st) nodata++;
    const name = en ? (COUNTY_EN[c] ?? c) : c;
    const rng = st ? (st.min === st.max ? `${st.min}` : `${st.min}–${st.max}`) : "";
    units.push({
      k: c,
      name,
      d: g.d,
      a: g.a,
      w: null,
      fill: st ? classFill(st.cls) : NO_DATA_FILL,
      weak: !st || st.cls.k < 0.5,
      nodata: false,
      flip: false,
      nominal: false,
      tip: st
        ? en
          ? `${name}: township average ${st.mean} mg/L (${st.cls.en}), townships ${rng}`
          : `${name}：鄉鎮平均 ${st.mean} mg/L（${st.cls.zh}），鄉鎮範圍 ${rng}`
        : `${name}：${en ? "no township data" : "沒有鄉鎮數值"}`,
      showLabel: !NO_LABEL.has(c),
      label: en ? (countyLabel(c) === c ? name : name.replace(/ (City|County)$/, "")) : countyLabel(c),
    });
  }
  return { vb: cg.vb, units, nodata };
}

/** 全台鄉鎮的簡單平均（每個鄉鎮同權重；資料沒有供水人口，不能加權）與所屬分級——第一屏的預設答案 */
export function nationalMean(data: Raw = DATA): { mean: number; cls: HardClass } {
  const v = Object.values(data.towns).flatMap((c) => Object.values(c).map((x) => x[0]));
  const mean = Math.round(v.reduce((a, b) => a + b, 0) / v.length);
  return { mean, cls: classify(mean) };
}

/** 各分級的鄉鎮數（頁面與問答的數字從資料算，不手寫） */
export function classCounts(data: Raw = DATA): Record<ClassId, number> {
  const out: Record<ClassId, number> = { soft: 0, moderate: 0, hard: 0, "very-hard": 0 };
  for (const c of Object.values(data.towns)) for (const [v] of Object.values(c)) out[classify(v).id]++;
  return out;
}

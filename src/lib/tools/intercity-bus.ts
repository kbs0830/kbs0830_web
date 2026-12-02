import type { FaqItem } from "@/lib/content/tool-faq";
import raw from "../../../public/intercity-bus/west.json";

// 西部幹線國道客運（2026-12-02）：資料由 scripts/build-intercity-bus.mjs 從交通部公路客運開放資料（TDX／PTX）整理成 public/intercity-bus/west.json。
// 這個檔只做「讀資料、算統計、組文字」，沒有任何外部連線。規則寫在腳本開頭：
//  - 城市＝站牌座標落在市中心半徑內（台北 13 km、桃園 12、機場 4、新竹 12、台中 15、嘉義 10、台南 12、高雄 14）
//  - 一個城市對（A→B）的一班車＝從 A 城第一個站發車、到 B 城第一個站的那一班；行車時間就是這兩站的表定時間差
//  - 平日＝週三有開、假日＝週日有開（表定；連假加班車、特殊日期不處理）
export type CityCode = "TPE" | "TYN" | "APT" | "HSZ" | "TXG" | "CYI" | "TNN" | "KHH";

export interface BusCity {
  code: CityCode;
  slug: string;
  zh: string;
  en: string;
  /** 這個「城市」包含哪些範圍（頁面上的說明） */
  areaZh: string;
  areaEn: string;
}

// 由北到南（機場放在桃園後面）
export const CITIES: BusCity[] = [
  { code: "TPE", slug: "taipei", zh: "台北", en: "Taipei", areaZh: "台北市、板橋、三重一帶", areaEn: "Taipei City, Banqiao and Sanchong" },
  { code: "TYN", slug: "taoyuan", zh: "桃園", en: "Taoyuan", areaZh: "桃園、中壢一帶", areaEn: "Taoyuan and Zhongli" },
  { code: "APT", slug: "airport", zh: "桃園機場", en: "Taoyuan Airport", areaZh: "桃園國際機場第一、第二航廈", areaEn: "Taoyuan International Airport, Terminals 1 and 2" },
  { code: "HSZ", slug: "hsinchu", zh: "新竹", en: "Hsinchu", areaZh: "新竹市、竹北一帶", areaEn: "Hsinchu City and Zhubei" },
  { code: "TXG", slug: "taichung", zh: "台中", en: "Taichung", areaZh: "台中市區、豐原、烏日一帶", areaEn: "Taichung city, Fengyuan and Wuri" },
  { code: "CYI", slug: "chiayi", zh: "嘉義", en: "Chiayi", areaZh: "嘉義市與周邊", areaEn: "Chiayi City and its surroundings" },
  { code: "TNN", slug: "tainan", zh: "台南", en: "Tainan", areaZh: "台南市區、永康一帶", areaEn: "Tainan city and Yongkang" },
  { code: "KHH", slug: "kaohsiung", zh: "高雄", en: "Kaohsiung", areaZh: "高雄市區、楠梓一帶", areaEn: "Kaohsiung city and Nanzi" },
];
const IDX = Object.fromEntries(CITIES.map((c, i) => [c.code, i])) as Record<CityCode, number>;
export const cityByCode = (c: CityCode) => CITIES[IDX[c]];
const cityBySlug = (s: string) => CITIES.find((c) => c.slug === s);

export const DATA_UPDATED: string = raw.scheduleUpdated;
export const DATA_GENERATED: string = raw.generated;
export const SOURCE = { label: "交通部 TDX 運輸資料流通服務：公路客運（InterCity）路線、站序、時刻表", labelEn: "MOTC TDX Transport Data eXchange: intercity bus routes, stop sequences and timetables", url: "https://tdx.transportdata.tw/" };
export const LICENSE = { label: "政府資料開放授權條款－第 1 版", labelEn: "Open Government Data License, Version 1.0", url: "https://data.gov.tw/license" };

type RawOp = { zh: string; en: string | null; routes: string[] };
type RawPair = { ops: RawOp[]; trips: [number, number, number, number][]; from: { name: string; count: number }[]; to: { name: string; count: number }[] };
const PAIRS = raw.pairs as unknown as Record<string, RawPair>;

export const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** 139 → 「2 小時 19 分」／「2 h 19 min」 */
export function durText(min: number, en: boolean): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (en) return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
  return h ? (m ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分`;
}
const median = (a: number[]) => {
  const s = a.toSorted((x, y) => x - y);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};
const WD = 1;
const SU = 2;

export interface OpStat {
  zh: string;
  en: string | null;
  routes: string[];
  wd: number;
  su: number;
  med: number;
  first: number;
  last: number;
}
export interface DirStat {
  from: BusCity;
  to: BusCity;
  wd: number;
  su: number;
  /** 行車時間（分）：中位數、最短、最長（以平日班次算；平日沒有就用全部） */
  med: number;
  min: number;
  max: number;
  first: number;
  last: number;
  /** 06:00～22:00 的平均班距（分），平日 */
  headway: number;
  hourWd: number[];
  hourSu: number[];
  /** 平日全部發車時間（分），由早到晚 */
  timesWd: number[];
  peak: { hour: number; n: number };
  ops: OpStat[];
  fromStops: { name: string; count: number }[];
  toStops: { name: string; count: number }[];
}

export function dirStat(a: CityCode, b: CityCode): DirStat | null {
  const p = PAIRS[`${a}>${b}`];
  if (!p) return null;
  const wdTrips = p.trips.filter((t) => t[3] & WD);
  const suTrips = p.trips.filter((t) => t[3] & SU);
  const basis = wdTrips.length ? wdTrips : p.trips;
  const hour = (ts: typeof p.trips) => {
    const h = Array<number>(24).fill(0);
    for (const t of ts) h[Math.floor(t[0] / 60) % 24]++;
    return h;
  };
  const hourWd = hour(wdTrips);
  const peakH = hourWd.reduce((best, n, h) => (n > hourWd[best] ? h : best), 0);
  const day = wdTrips.filter((t) => t[0] >= 360 && t[0] < 1320).length;
  const durs = basis.map((t) => t[1]);
  const ops: OpStat[] = p.ops
    .map((o, i) => {
      const mine = p.trips.filter((t) => t[2] === i);
      const mineWd = mine.filter((t) => t[3] & WD);
      const base = mineWd.length ? mineWd : mine;
      const starts = base.map((t) => t[0]);
      return {
        zh: o.zh,
        en: o.en,
        routes: o.routes,
        wd: mineWd.length,
        su: mine.filter((t) => t[3] & SU).length,
        med: median(base.map((t) => t[1])),
        first: Math.min(...starts),
        last: Math.max(...starts),
      };
    })
    .toSorted((x, y) => y.wd - x.wd || y.su - x.su);
  return {
    from: cityByCode(a),
    to: cityByCode(b),
    wd: wdTrips.length,
    su: suTrips.length,
    med: median(durs),
    min: Math.min(...durs),
    max: Math.max(...durs),
    first: Math.min(...basis.map((t) => t[0])),
    last: Math.max(...basis.map((t) => t[0])),
    headway: day ? Math.round(960 / day) : 0,
    hourWd,
    hourSu: hour(suTrips),
    timesWd: wdTrips.map((t) => t[0]).toSorted((x, y) => x - y),
    peak: { hour: peakH, n: hourWd[peakH] },
    ops,
    fromStops: p.from.slice(0, 3),
    toStops: p.to.slice(0, 3),
  };
}

// ── 城市對（不分方向）的頁面：兩個方向至少有一個平日班次 ≥ 5 才做頁，其他組合頁面上寫「資料裡沒有」 ──
const MIN_WD = 5;
export interface BusPair {
  slug: string;
  a: BusCity;
  b: BusCity;
  ab: DirStat | null;
  ba: DirStat | null;
}
export function pairSlug(x: CityCode, y: CityCode): string {
  const [a, b] = IDX[x] < IDX[y] ? [x, y] : [y, x];
  return `${cityByCode(a).slug}-${cityByCode(b).slug}`;
}
function build(a: BusCity, b: BusCity): BusPair | null {
  const ab = dirStat(a.code, b.code);
  const ba = dirStat(b.code, a.code);
  if (Math.max(ab?.wd ?? 0, ba?.wd ?? 0) < MIN_WD) return null;
  return { slug: `${a.slug}-${b.slug}`, a, b, ab, ba };
}
export const BUS_PAIRS: BusPair[] = CITIES.flatMap((a, i) => CITIES.slice(i + 1).map((b) => build(a, b))).filter((p): p is BusPair => p !== null);
export const PAIR_SLUGS = BUS_PAIRS.map((p) => p.slug);
export const pairBySlug = (slug: string) => BUS_PAIRS.find((p) => p.slug === slug);
export function pairParts(slug: string): [BusCity, BusCity] | null {
  const [x, y] = slug.split("-");
  const a = cityBySlug(x);
  const b = cityBySlug(y);
  return a && b ? [a, b] : null;
}
export const hasPair = (x: CityCode, y: CityCode) => PAIR_SLUGS.includes(pairSlug(x, y));

/** 首頁選擇器用的精簡資料：每個「出發→目的」一筆 */
export interface PickSummary {
  wd: number;
  su: number;
  med: number;
  first: string;
  last: string;
  headway: number;
  ops: { zh: string; en: string | null }[];
}
export function pickSummaries(): Record<string, PickSummary> {
  const out: Record<string, PickSummary> = {};
  for (const p of BUS_PAIRS) {
    for (const d of [p.ab, p.ba]) {
      if (!d || d.wd < 1) continue;
      out[`${d.from.code}>${d.to.code}`] = {
        wd: d.wd,
        su: d.su,
        med: d.med,
        first: hhmm(d.first),
        last: hhmm(d.last),
        headway: d.headway,
        ops: d.ops.filter((o) => o.wd > 0).map((o) => ({ zh: o.zh, en: o.en })),
      };
    }
  }
  return out;
}

export const opName = (o: { zh: string; en: string | null }, en: boolean) => (en ? (o.en ?? o.zh) : o.zh);
/** 英文頁上沒有英文名稱的業者（資料裡沒有 En）會顯示中文，要加 lang */
export const opNeedsLang = (o: { en: string | null }, en: boolean) => en && !o.en;

const cityName = (c: BusCity, en: boolean) => (en ? c.en : c.zh);

// ── 常見問答（文字全部由資料算出來，數字不手寫） ──
function dirFaq(a: CityCode, b: CityCode): FaqItem | null {
  const d = dirStat(a, b);
  if (!d || d.wd < MIN_WD) return null;
  const ops = d.ops.filter((o) => o.wd > 0);
  const opsZh = ops.map((o) => `${o.zh}（${o.routes.slice(0, 4).join("、")}）`).join("、");
  const opsEn = ops.map((o) => `${o.en ?? o.zh} (${o.routes.slice(0, 4).join(", ")})`).join(", ");
  const f = d.from;
  const t = d.to;
  return {
    q: `${f.zh}到${t.zh}搭國道客運要多久、一天幾班？`,
    a: `表定行車時間約 ${durText(d.med, false)}（${durText(d.min, false)}～${durText(d.max, false)}），平日約 ${d.wd} 班、假日約 ${d.su} 班，首班 ${hhmm(d.first)}、末班 ${hhmm(d.last)}。業者與路線：${opsZh}。資料日期 ${DATA_UPDATED}，以業者公告為準。`,
    qEn: `How long is the highway bus from ${f.en} to ${t.en}, and how many run a day?`,
    aEn: `The scheduled time is about ${durText(d.med, true)} (${durText(d.min, true)} to ${durText(d.max, true)}). About ${d.wd} departures on a weekday and ${d.su} on a Sunday, first at ${hhmm(d.first)} and last at ${hhmm(d.last)}. Operators and routes: ${opsEn}. Data dated ${DATA_UPDATED}; check the operator for the latest timetable.`,
    source: { label: SOURCE.label, labelEn: SOURCE.labelEn, url: SOURCE.url },
  };
}

export function pairFaq(p: BusPair): FaqItem[] {
  const items: FaqItem[] = [];
  const f1 = dirFaq(p.a.code, p.b.code);
  const f2 = dirFaq(p.b.code, p.a.code);
  if (f1) items.push(f1);
  if (f2) items.push(f2);
  items.push({
    q: `這裡的「${p.a.zh}」「${p.b.zh}」是指哪些站？`,
    a: `${p.a.zh}＝${p.a.areaZh}；${p.b.zh}＝${p.b.areaZh}。行車時間是從出發城市的第一個站，算到抵達城市的第一個站，所以到站不一定是最大的轉運站，實際上下車站請看頁面上的「常見上下車站」。`,
    qEn: `Which stops count as "${p.a.en}" and "${p.b.en}" here?`,
    aEn: `${p.a.en} covers ${p.a.areaEn}; ${p.b.en} covers ${p.b.areaEn}. Travel time runs from the first stop in the departure city to the first stop in the arrival city, so the arrival stop is not always the biggest terminal. See "Common boarding and arrival stops" on the page.`,
  });
  return items;
}

export const HUB_FAQ: FaqItem[] = [
  ...(["TPE>TXG", "TPE>KHH", "TXG>KHH"] as const)
    .map((k) => dirFaq(k.slice(0, 3) as CityCode, k.slice(4) as CityCode))
    .filter((x): x is FaqItem => x !== null),
  {
    q: "國道客運的班次時間是從哪裡來的？準嗎？",
    a: `來自交通部公路客運開放資料（TDX 運輸資料流通服務）的路線、站序與時刻表，資料日期 ${DATA_UPDATED}。這是業者申報的「表定」時間，不是即時到站；連假加班車、臨時停駛、塞車都不在裡面，出發前請查業者官網或客服。`,
    qEn: "Where do the bus timetables come from, and how accurate are they?",
    aEn: `They come from the Ministry of Transportation and Communications' intercity bus open data (TDX Transport Data eXchange): routes, stop sequences and timetables, dated ${DATA_UPDATED}. These are scheduled times, not live arrivals, and do not include holiday extra runs, suspensions or traffic. Check the operator before you travel.`,
    source: { label: SOURCE.label, labelEn: SOURCE.labelEn, url: SOURCE.url },
  },
  {
    q: "為什麼有些城市之間查不到班次（例如台南到高雄）？",
    a: "這個工具只收「國道客運」，而且只算西部幹線上的八個點（台北、桃園、桃園機場、新竹、台中、嘉義、台南、高雄）。資料裡沒有符合條件、表定直達的班次，就照實寫「沒有資料」，不用別的路線湊數；兩個城市很近的組合，多半是搭火車或高鐵。",
    qEn: "Why are some city pairs missing (for example Tainan to Kaohsiung)?",
    aEn: "This tool only covers highway coaches between eight points on the western corridor (Taipei, Taoyuan, Taoyuan Airport, Hsinchu, Taichung, Chiayi, Tainan, Kaohsiung). Where the data has no qualifying scheduled departures, it says so instead of padding with other services.",
  },
  {
    q: "票價在哪裡看？",
    a: "這份資料沒有票價，所以這個工具不寫票價，避免寫出過時的數字。票價請查各業者官網或到站公告。",
    qEn: "Where can I see fares?",
    aEn: "The timetable data has no fares, so this tool does not show any, to avoid stale numbers. Check the operator's website or the terminal notice.",
  },
];

export const BUS_ASOF_NOTE = {
  zh: `資料日期：${DATA_UPDATED}（資料來源更新日）。`,
  en: `Data dated ${DATA_UPDATED} (source update date).`,
};
export const DATA_FILE = "/intercity-bus/west.json";
export { cityName };

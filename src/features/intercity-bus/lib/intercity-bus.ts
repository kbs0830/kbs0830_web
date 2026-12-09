import type { FaqItem } from "@/shared/registry/faq-sources";
import raw from "../../../../public/intercity-bus/west.json";

// 六都＋桃園機場的國道客運（2026-12-02）：資料由 scripts/build-intercity-bus.mjs 從交通部公路客運開放資料（TDX／PTX）整理成 public/intercity-bus/west.json。
// 這個檔只做「讀資料、整理成頁面要的形狀、組文字」，沒有外部連線。規則寫在腳本開頭：
//  - 城市＝站牌所在縣市（台北、新北、桃園、台中、台南、高雄）；桃園機場是獨立一個點；台北⇄新北同生活圈不算城市對
//  - 一個方向（A→B）的一班車＝從 A 城第一個站發車、到 B 城第一個站；行車時間就是這兩站的表定時間差
//  - 同業者、同路線號碼、同起訖站合成一列；票價只放資料裡起訖站剛好對得上的，對不上就不寫
//  - 平日＝週三有開、假日＝週日有開（表定；連假加班車、特殊日期不處理）
export type CityCode = "TPE" | "NWT" | "TYN" | "APT" | "TXG" | "TNN" | "KHH";

export interface BusCity {
  code: CityCode;
  zh: string;
  en: string;
  areaZh: string;
  areaEn: string;
}

// 由北到南（機場放在桃園後面）
export const CITIES: BusCity[] = [
  { code: "TPE", zh: "台北", en: "Taipei", areaZh: "台北市", areaEn: "Taipei City" },
  { code: "NWT", zh: "新北", en: "New Taipei", areaZh: "新北市（板橋、三重、新莊等）", areaEn: "New Taipei City (Banqiao, Sanchong, Xinzhuang and more)" },
  { code: "TYN", zh: "桃園", en: "Taoyuan", areaZh: "桃園市（桃園、中壢等，不含機場）", areaEn: "Taoyuan City (Taoyuan, Zhongli and more, airport excluded)" },
  { code: "APT", zh: "桃園機場", en: "Taoyuan Airport", areaZh: "桃園國際機場第一、第二航廈", areaEn: "Taoyuan International Airport, Terminals 1 and 2" },
  { code: "TXG", zh: "台中", en: "Taichung", areaZh: "台中市", areaEn: "Taichung City" },
  { code: "TNN", zh: "台南", en: "Tainan", areaZh: "台南市", areaEn: "Tainan City" },
  { code: "KHH", zh: "高雄", en: "Kaohsiung", areaZh: "高雄市", areaEn: "Kaohsiung City" },
];
const byCode = (c: string) => CITIES.find((x) => x.code === c);

export const DATA_UPDATED: string = raw.scheduleUpdated;
export const SOURCE = {
  label: "交通部 TDX 運輸資料流通服務：公路客運（InterCity）路線、站序、時刻表、票價",
  labelEn: "MOTC TDX Transport Data eXchange: intercity bus routes, stop sequences, timetables and fares",
  url: "https://tdx.transportdata.tw/",
};
export const LICENSE = { label: "政府資料開放授權條款－第 1 版", labelEn: "Open Government Data License, Version 1.0", url: "https://data.gov.tw/license" };
export const DATA_FILE = "/intercity-bus/west.json";

/** 查證過網址能開的業者官網（其他業者資料裡沒有、也沒查到可靠網址，頁面上寫「請洽業者」） */
export const OPERATOR_SITES: Record<string, string> = {
  統聯客運: "https://www.ubus.com.tw/",
  國光客運: "https://www.kingbus.com.tw/",
  和欣客運: "https://www.ebus.com.tw/",
  亞通客運: "https://www.yatung.com.tw/",
};

type Fare = Partial<Record<"s4" | "s3" | "s2", [number, number | null, number | null]>>;
interface RawRoute {
  op: string;
  en: string | null;
  no: string;
  from: string;
  to: string;
  via: string[];
  wd: number;
  su: number;
  med: number;
  first: number;
  last: number;
  fare: Fare | null;
  /** 票價不是這一列起訖站的，而是同一班車上同城市別的兩站（[起站, 訖站]）；null＝就是這一列的起訖站 */
  fareAt?: [string, string];
}
interface RawPair {
  routes: RawRoute[];
  hourWd: number[];
  hourSu: number[];
}
const PAIRS = raw.pairs as unknown as Record<string, RawPair>;

export const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** 139 → 「2 小時 19 分」／「2 h 19 min」 */
export function durText(min: number, en: boolean): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (en) return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
  return h ? (m ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分`;
}

/** 頁面（client 元件）用的一列路線：業者名稱已依語言換好 */
export interface RouteRow {
  op: string;
  /** 英文頁上這個業者沒有英文名稱（顯示中文，要標 lang） */
  opZh: boolean;
  site: string | null;
  no: string;
  from: string;
  to: string;
  via: string[];
  wd: number;
  su: number;
  med: number;
  first: number;
  last: number;
  fare: Fare | null;
  /** 票價是同一班車別的站對的（[起站, 訖站]）；null＝就是這一列的起訖站 */
  fareAt: [string, string] | null;
  /** 排序用：最便宜的全票，沒有票價是 null */
  minFare: number | null;
}
export interface ExplorerPair {
  routes: RouteRow[];
  hourWd: number[];
  hourSu: number[];
}
export interface ExplorerData {
  cities: { code: string; label: string; area: string }[];
  pairs: Record<string, ExplorerPair>;
}

export function explorerData(en: boolean): ExplorerData {
  const pairs: Record<string, ExplorerPair> = {};
  for (const [k, p] of Object.entries(PAIRS)) {
    pairs[k] = {
      hourWd: p.hourWd,
      hourSu: p.hourSu,
      routes: p.routes.map((r) => {
        const fares = r.fare ? Object.values(r.fare).map((f) => f[0]) : [];
        return {
          op: en ? (r.en ?? r.op) : r.op,
          opZh: en && !r.en,
          site: OPERATOR_SITES[r.op] ?? null,
          no: r.no,
          from: r.from,
          to: r.to,
          via: r.via,
          wd: r.wd,
          su: r.su,
          med: r.med,
          first: r.first,
          last: r.last,
          fare: r.fare,
          fareAt: r.fareAt ?? null,
          minFare: fares.length ? Math.min(...fares) : null,
        };
      }),
    };
  }
  return { cities: CITIES.map((c) => ({ code: c.code, label: en ? c.en : c.zh, area: en ? c.areaEn : c.areaZh })), pairs };
}

// ── 統計（常見問答用；頁面上的統計在 client 元件裡用同一份資料算） ──
export function dirTotals(a: CityCode, b: CityCode) {
  const p = PAIRS[`${a}>${b}`];
  if (!p) return null;
  const wd = p.hourWd.reduce((x, y) => x + y, 0);
  const su = p.hourSu.reduce((x, y) => x + y, 0);
  if (!wd) return null;
  const meds = p.routes.filter((r) => r.wd > 0).map((r) => r.med);
  const weighted = Math.round(p.routes.reduce((s, r) => s + r.med * r.wd, 0) / Math.max(1, p.routes.reduce((s, r) => s + r.wd, 0)));
  const fares = p.routes.flatMap((r) => (r.fare ? Object.values(r.fare).map((f) => f[0]) : []));
  return {
    wd,
    su,
    routes: p.routes.length,
    min: Math.min(...meds),
    max: Math.max(...meds),
    avg: weighted,
    fareMin: fares.length ? Math.min(...fares) : null,
    fareMax: fares.length ? Math.max(...fares) : null,
    first: Math.min(...p.routes.filter((r) => r.wd > 0).map((r) => r.first)),
    last: Math.max(...p.routes.filter((r) => r.wd > 0).map((r) => r.last)),
  };
}

function dirFaq(a: CityCode, b: CityCode): FaqItem | null {
  const t = dirTotals(a, b);
  const f = byCode(a);
  const g = byCode(b);
  if (!t || !f || !g) return null;
  const fareZh = t.fareMin ? `全票約 ${t.fareMin}～${t.fareMax} 元（依業者與座位）。` : "";
  const fareEn = t.fareMin ? `Full fares run about NT$${t.fareMin} to ${t.fareMax} depending on operator and seat. ` : "";
  return {
    q: `${f.zh}到${g.zh}搭國道客運要多久、多少錢、一天幾班？`,
    a: `表定行車時間約 ${durText(t.min, false)}～${durText(t.max, false)}，${t.routes} 條路線平日合計約 ${t.wd} 班、假日約 ${t.su} 班，首班 ${hhmm(t.first)}、末班 ${hhmm(t.last)}。${fareZh}資料日期 ${DATA_UPDATED}，以業者公告為準。`,
    qEn: `How long is the highway bus from ${f.en} to ${g.en}, what does it cost and how many run a day?`,
    aEn: `Scheduled travel time is about ${durText(t.min, true)} to ${durText(t.max, true)}. ${t.routes} routes run about ${t.wd} departures on a weekday and ${t.su} on a Sunday, first at ${hhmm(t.first)} and last at ${hhmm(t.last)}. ${fareEn}Data dated ${DATA_UPDATED}; check the operator for the latest timetable.`,
    source: { label: SOURCE.label, labelEn: SOURCE.labelEn, url: SOURCE.url },
  };
}

export const HUB_FAQ: FaqItem[] = [
  ...(
    [
      ["TPE", "TXG"],
      ["TPE", "KHH"],
      ["TXG", "KHH"],
      ["TPE", "APT"],
    ] as [CityCode, CityCode][]
  )
    .map(([a, b]) => dirFaq(a, b))
    .filter((x): x is FaqItem => x !== null),
  {
    q: "國道客運的班次、票價是從哪裡來的？準嗎？",
    a: `來自交通部公路客運開放資料（TDX 運輸資料流通服務）的路線、站序、時刻表與票價，資料日期 ${DATA_UPDATED}。這是業者申報的「表定」時間與票價，不是即時到站；連假加班車、臨時停駛、塞車、票價調整都可能不同，出發前請查業者官網。`,
    qEn: "Where do the timetables and fares come from, and how accurate are they?",
    aEn: `They come from the Ministry of Transportation and Communications' intercity bus open data (TDX Transport Data eXchange): routes, stop sequences, timetables and fares, dated ${DATA_UPDATED}. These are scheduled times and filed fares, not live data; holiday extra runs, suspensions, traffic and fare changes can differ. Check the operator before you travel.`,
    source: { label: SOURCE.label, labelEn: SOURCE.labelEn, url: SOURCE.url },
  },
  {
    q: "學生票、敬老票、來回優惠在哪裡看？",
    a: "這份資料只有全票、半票與部分電子票證價格，沒有學生票、敬老票與來回優惠的完整規則，所以這個工具不寫，也不猜。請到各業者官網查：統聯、國光、和欣、亞通的網址附在查詢結果下方。",
    qEn: "Where can I see student, senior and round-trip fares?",
    aEn: "The data only has full and half fares and some e-ticket prices, not the full rules for student, senior or round-trip tickets, so this tool does not show or guess them. Check the operator's site; links for United Highway, Kuo-Kuang, Ho-Hsin and Yatung are listed under the results.",
  },
  {
    q: "為什麼有些城市之間查不到班次？",
    a: "這個工具只收六都（台北、新北、桃園、台中、台南、高雄）加桃園機場之間的國道客運，而且只算「表定直達」：從出發城市第一個站發車、後面有停到目的城市。資料裡沒有符合條件的班次，就照實寫「沒有資料」；台北與新北是同一個生活圈，也不當成城市對。",
    qEn: "Why are some city pairs missing?",
    aEn: "This tool only covers highway coaches between the six special municipalities (Taipei, New Taipei, Taoyuan, Taichung, Tainan, Kaohsiung) and Taoyuan Airport, counted as scheduled departures that call at both cities. Where the data has none it says so; Taipei and New Taipei are one metro area and are not treated as a pair.",
  },
];

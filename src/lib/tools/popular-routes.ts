import { airlineOf, ROUTE_FLIGHTS, type RouteFlight } from "@/lib/tools/route-flights";
import { flightHours, greatCircleKm, hm, kmToMiles } from "@/lib/tools/flight-calc";

// 熱門航線距離頁（TODO V3，2026-11-27）：台灣 5 個機場 × 日本 7 個機場，去程＋回程各一頁＝70 頁（2026-12-01 擴充），網址 /tools/airport-distance/tpe-fuk。
// 起因：Google 自動完成有「台北到福岡飛行距離」「桃園 機場 距離」，搜的人想直接看到答案，不是一個空的輸入框。
// 座標取自 public/data/airports.json（OurAirports，公共領域）；測試會比對兩邊一致，改了資料這裡會抓到。
// 距離、粗估時間、時差是算的；直飛班號只放查得到出處的（route-flights.ts），沒資料就照實寫沒資料。

export type RouteAirport = { code: string; label: string; name: string; city: string; lat: number; lon: number };

/** 出發：台灣 5 個有國際線的機場 */
export const ORIGINS: RouteAirport[] = [
  { code: "TPE", label: "台北（桃園）", name: "桃園機場", city: "台北", lat: 25.078, lon: 121.233 },
  { code: "TSA", label: "台北（松山）", name: "松山機場", city: "台北", lat: 25.067, lon: 121.553 },
  { code: "KHH", label: "高雄", name: "小港機場", city: "高雄", lat: 22.577, lon: 120.35 },
  { code: "RMQ", label: "台中", name: "台中機場", city: "台中", lat: 24.265, lon: 120.621 },
  { code: "TNN", label: "台南", name: "台南機場", city: "台南", lat: 22.95, lon: 120.206 },
];

/** 目的地：台灣人最常飛的 7 個日本機場（2026-12-01 補那霸 OKA） */
export const DESTINATIONS: RouteAirport[] = [
  { code: "FUK", label: "福岡", name: "福岡機場", city: "福岡", lat: 33.586, lon: 130.451 },
  { code: "NRT", label: "東京（成田）", name: "成田機場", city: "東京", lat: 35.769, lon: 140.389 },
  { code: "HND", label: "東京（羽田）", name: "羽田機場", city: "東京", lat: 35.55, lon: 139.787 },
  { code: "KIX", label: "大阪（關西）", name: "關西機場", city: "大阪", lat: 34.427, lon: 135.244 },
  { code: "NGO", label: "名古屋", name: "中部國際機場", city: "名古屋", lat: 34.858, lon: 136.805 },
  { code: "CTS", label: "札幌（新千歲）", name: "新千歲機場", city: "札幌", lat: 42.775, lon: 141.69 },
  { code: "OKA", label: "沖繩（那霸）", name: "那霸機場", city: "沖繩", lat: 26.192, lon: 127.64 },
];

export type RouteInfo = {
  slug: string;
  from: RouteAirport;
  to: RouteAirport;
  /** true＝日本→台灣（回程頁） */
  inbound: boolean;
  km: number;
  miles: number;
  hours: number;
  /** 「約 2 小時 10 分」這種字串 */
  time: string;
  title: string;
  description: string;
  answer: string;
  /** 時差說明：日本比台灣快 1 小時（兩邊都沒有夏令時間） */
  zone: string;
  flights: { code: string; airline: string | null; src: RouteFlight["src"] }[];
  /** 小港看板有這條航線的班次（頁面有時刻表） */
  board: boolean;
};

const nf = new Intl.NumberFormat("en-US");
const round10 = (n: number) => Math.round(n / 10) * 10; // 距離寫到十位，避免假精準

/** 「台北（桃園，TPE）」「福岡（FUK）」：括號已經有了就把代碼塞進同一組括號，不要變成兩組 */
export const withCode = (a: RouteAirport) => (a.label.includes("（") ? a.label.replace("）", `，${a.code}）`) : `${a.label}（${a.code}）`);

export const routeSlug = (from: string, to: string) => `${from.toLowerCase()}-${to.toLowerCase()}`;

/** 去程（台灣→日本）＋回程（日本→台灣），共 70 條 */
export function allRouteSlugs(): string[] {
  return ORIGINS.flatMap((o) => DESTINATIONS.flatMap((d) => [routeSlug(o.code, d.code), routeSlug(d.code, o.code)]));
}

export function routeInfo(slug: string): RouteInfo | null {
  const parts = slug.toUpperCase().split("-");
  if (parts.length !== 2 || slug !== slug.toLowerCase()) return null;
  const [f, t] = parts;
  let from: RouteAirport | undefined, to: RouteAirport | undefined;
  let inbound = false;
  if ((from = ORIGINS.find((o) => o.code === f)) && (to = DESTINATIONS.find((d) => d.code === t))) inbound = false;
  else if ((from = DESTINATIONS.find((d) => d.code === f)) && (to = ORIGINS.find((o) => o.code === t))) inbound = true;
  else return null;
  const km = greatCircleKm(from, to);
  const hours = flightHours(km);
  const time = `約 ${hm(hours)}`;
  const kmText = nf.format(round10(km));
  const miText = nf.format(round10(kmToMiles(km)));
  const answer = `${withCode(from)}到${withCode(to)}的直線距離約 ${kmText} 公里（${miText} 英里），飛行${time}。`;
  const zone = "日本時間比台灣快 1 小時（兩地都沒有夏令時間）";
  const flights = (ROUTE_FLIGHTS[`${from.code}-${to.code}`] ?? []).map((x) => ({ ...x, airline: airlineOf(x.code) }));
  const airlineNames = [...new Set(flights.map((x) => x.airline).filter(Boolean))] as string[];
  // 小港看板有資料的航線（高雄出發／抵達）頁面上有時刻表，標題、描述照「X飛Y時刻表」的搜尋寫法
  const board = flights.some((x) => x.src === "board");
  const flightText = flights.length
    ? `${board ? "小港機場看板記錄的直飛班次" : "有直飛班次紀錄"}：${airlineNames.join("、")}（${flights.map((x) => x.code).join("、")}）${board ? `，列出${inbound ? "抵達" : "起飛"}時間的時刻表` : ""}。`
    : "本站沒有這條航線的直飛班次資料。";
  return {
    slug: routeSlug(from.code, to.code),
    from,
    to,
    inbound,
    km,
    miles: kmToMiles(km),
    hours,
    time,
    title: board
      ? `${from.label}飛${to.label}時刻表與飛行時間：直飛班次、${inbound ? "抵達" : "起飛"}時間、${time}`
      : `${from.label}飛${to.label}多久？距離約 ${kmText} 公里、${time}${flights.length ? "、直飛航空" : ""}`,
    description: `${answer}${zone}。${flightText}時間用 800 km/h 加 30 分鐘起降粗估，實際會依風向跟航路不同。`,
    answer,
    zone,
    flights,
    board,
  };
}

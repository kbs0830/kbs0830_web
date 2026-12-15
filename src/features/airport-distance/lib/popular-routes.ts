import type { FaqEntry } from "@/shared/registry/faq-sources";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";
import { daysLabel, scheduledBlockMinutes, scheduledFlights } from "@/features/airport-distance/lib/air-schedule";
import { BOARD_PLACES } from "@/features/airport-distance/lib/route-timetable";
import { flightHours, greatCircleKm, hm, kmToMiles, roundDist } from "@/features/airport-distance/lib/flight-calc";

// 熱門航線距離頁（TODO V3，2026-11-27）：台灣 5 個機場 × 日本 7 個機場，去程＋回程各一頁＝70 頁（2026-12-01 擴充）；2026-12-02 再補 10 個日本地方機場（只有桃園出發，去回各一頁＝20 頁，共 90 頁），網址 /tools/airport-distance/tpe-fuk。
// 起因：Google 自動完成有「台北到福岡飛行距離」「桃園 機場 距離」，搜的人想直接看到答案，不是一個空的輸入框。
// 座標取自 public/data/airports.json（OurAirports，公共領域）；測試會比對兩邊一致，改了資料這裡會抓到。
// 距離、粗估時間、時差是算的；直飛班次由 TDX 航空表定產生（air-schedule.ts，2026-12-06 起；之前是人工整理的看板／飛行紀錄班號），沒資料就照實寫沒資料。

export type RouteAirport = {
  code: string; label: string; name: string; city: string; lat: number; lon: number; labelEn: string; nameEn: string;
  /** 標題用名稱：「桃園（台北）」「成田（東京）」，同時接住機場名跟城市名的搜尋（2026-12-02） */
  tn: string;
  /** 問答與內文用的短名：桃園、成田 */
  sn: string;
  snEn: string;
  /** 別名：搜尋的人會用的叫法（城市、機場俗稱） */
  aka: string[];
  /** 同城市的另一個機場（桃園↔松山、成田↔羽田） */
  sib?: string;
  /** 一句話說明別名跟這個機場的關係（問答、內文用）；沒有就不寫 */
  blurb?: string;
  blurbEn?: string;
  /** 只有這些台灣機場出發有航線頁（沒寫＝全部）；日本新增的小機場只放桃園 */
  only?: string[];
};

/** 出發：台灣 5 個有國際線的機場 */
export const ORIGINS: RouteAirport[] = [
  { code: "TPE", label: "台北（桃園）", labelEn: "Taipei (Taoyuan)", nameEn: "Taoyuan Airport", name: "桃園機場", city: "台北", lat: 25.078, lon: 121.233, tn: "桃園（台北）", sn: "桃園", snEn: "Taoyuan", aka: ["台北", "桃園機場", "桃機"], sib: "TSA", blurb: "桃園機場（TPE，台灣桃園國際機場）是台北的主要國際機場，「台北飛…」大多指這裡；台北市區的松山機場（TSA）是台北的另一個機場。", blurbEn: "Taoyuan Airport (TPE, Taiwan Taoyuan International) is Taipei's main international airport and is what most people mean by flying from Taipei; Songshan Airport (TSA) in downtown Taipei is the city's other airport." },
  { code: "TSA", label: "台北（松山）", labelEn: "Taipei (Songshan)", nameEn: "Songshan Airport", name: "松山機場", city: "台北", lat: 25.067, lon: 121.553, tn: "松山（台北）", sn: "松山", snEn: "Songshan", aka: ["台北", "松山機場"], sib: "TPE", blurb: "松山機場（TSA）在台北市區，是台北的另一個機場（主要國際機場是桃園 TPE）；從台北飛日本，兩個機場的距離與時間不同，可以兩頁比一比。", blurbEn: "Songshan Airport (TSA) sits in downtown Taipei and is the city's other airport (the main international one is Taoyuan, TPE); distance and time to Japan differ a little between the two, so compare both pages." },
  { code: "KHH", label: "高雄", labelEn: "Kaohsiung", nameEn: "Kaohsiung Airport", name: "小港機場", city: "高雄", lat: 22.577, lon: 120.35, tn: "高雄", sn: "高雄", snEn: "Kaohsiung", aka: ["高雄", "小港機場"] },
  { code: "RMQ", label: "台中", labelEn: "Taichung", nameEn: "Taichung Airport", name: "台中機場", city: "台中", lat: 24.265, lon: 120.621, tn: "台中", sn: "台中", snEn: "Taichung", aka: ["台中", "台中機場", "清泉崗"] },
  { code: "TNN", label: "台南", labelEn: "Tainan", nameEn: "Tainan Airport", name: "台南機場", city: "台南", lat: 22.95, lon: 120.206, tn: "台南", sn: "台南", snEn: "Tainan", aka: ["台南", "台南機場"] },
];

/** 目的地：台灣人最常飛的 7 個日本機場（2026-12-01 補那霸 OKA）＋ 2026-12-02 補 10 個只有桃園出發的地方機場（仙台、廣島、熊本…） */
export const DESTINATIONS: RouteAirport[] = [
  { code: "FUK", label: "福岡", labelEn: "Fukuoka", nameEn: "Fukuoka Airport", name: "福岡機場", city: "福岡", lat: 33.586, lon: 130.451, tn: "福岡", sn: "福岡", snEn: "Fukuoka", aka: ["福岡", "福岡機場"] },
  { code: "NRT", label: "東京（成田）", labelEn: "Tokyo (Narita)", nameEn: "Narita Airport", name: "成田機場", city: "東京", lat: 35.769, lon: 140.389, tn: "成田（東京）", sn: "成田", snEn: "Narita", aka: ["東京", "成田機場"], sib: "HND", blurb: "東京有成田（NRT）和羽田（HND）兩個主要機場，「飛東京」可能是其中任何一個；這頁是成田。", blurbEn: "Tokyo has two main airports, Narita (NRT) and Haneda (HND), and flying to Tokyo can mean either; this page is Narita." },
  { code: "HND", label: "東京（羽田）", labelEn: "Tokyo (Haneda)", nameEn: "Haneda Airport", name: "羽田機場", city: "東京", lat: 35.55, lon: 139.787, tn: "羽田（東京）", sn: "羽田", snEn: "Haneda", aka: ["東京", "羽田機場"], sib: "NRT", blurb: "東京有成田（NRT）和羽田（HND）兩個主要機場，「飛東京」可能是其中任何一個；這頁是羽田。", blurbEn: "Tokyo has two main airports, Narita (NRT) and Haneda (HND), and flying to Tokyo can mean either; this page is Haneda." },
  { code: "KIX", label: "大阪（關西）", labelEn: "Osaka (Kansai)", nameEn: "Kansai Airport", name: "關西機場", city: "大阪", lat: 34.427, lon: 135.244, tn: "關西（大阪）", sn: "關西", snEn: "Kansai", aka: ["大阪", "關西機場", "關西國際機場"], blurb: "「飛大阪」「飛關西」的國際線大多指關西國際機場（KIX），這頁就是它。", blurbEn: "Flights to Osaka or Kansai from abroad mostly land at Kansai International Airport (KIX), which is this page." },
  { code: "NGO", label: "名古屋", labelEn: "Nagoya", nameEn: "Chubu Centrair Airport", name: "中部國際機場", city: "名古屋", lat: 34.858, lon: 136.805, tn: "名古屋（中部）", sn: "名古屋", snEn: "Nagoya", aka: ["名古屋", "中部機場", "中部國際機場"], blurb: "名古屋的國際機場是中部國際機場（NGO，Centrair），一般簡稱「中部機場」。", blurbEn: "Nagoya's international airport is Chubu Centrair International Airport (NGO), often just called Chubu or Centrair." },
  { code: "CTS", label: "札幌（新千歲）", labelEn: "Sapporo (New Chitose)", nameEn: "New Chitose Airport", name: "新千歲機場", city: "札幌", lat: 42.775, lon: 141.69, tn: "新千歲（札幌・北海道）", sn: "新千歲", snEn: "New Chitose", aka: ["札幌", "北海道", "千歲機場", "新千歲機場"], blurb: "札幌、北海道的主要國際機場是新千歲機場（CTS），「札幌」「北海道」「千歲」常指同一個機場；北海道另有函館（HKD）、旭川（AKJ）機場。", blurbEn: "New Chitose Airport (CTS) is the main airport for Sapporo and Hokkaido, so Sapporo, Hokkaido and Chitose often mean the same airport; Hokkaido also has Hakodate (HKD) and Asahikawa (AKJ)." },
  { code: "OKA", label: "沖繩（那霸）", labelEn: "Okinawa (Naha)", nameEn: "Naha Airport", name: "那霸機場", city: "沖繩", lat: 26.192, lon: 127.64, tn: "那霸（沖繩）", sn: "那霸", snEn: "Naha", aka: ["沖繩", "那霸機場"], blurb: "沖繩本島的主要機場是那霸機場（OKA），「飛沖繩」「飛那霸」指的都是這裡。", blurbEn: "Naha Airport (OKA) is the main airport of Okinawa's main island, so flying to Okinawa or to Naha means the same airport." },
  { code: "SDJ", label: "仙台", labelEn: "Sendai", nameEn: "Sendai Airport", name: "仙台機場", city: "仙台", lat: 38.14, lon: 140.917, tn: "仙台", sn: "仙台", snEn: "Sendai", aka: ["仙台", "仙台機場"], only: ["TPE"] },
  { code: "HIJ", label: "廣島", labelEn: "Hiroshima", nameEn: "Hiroshima Airport", name: "廣島機場", city: "廣島", lat: 34.436, lon: 132.919, tn: "廣島", sn: "廣島", snEn: "Hiroshima", aka: ["廣島", "廣島機場"], only: ["TPE"] },
  { code: "KMJ", label: "熊本", labelEn: "Kumamoto", nameEn: "Kumamoto Airport", name: "熊本機場", city: "熊本", lat: 32.837, lon: 130.855, tn: "熊本", sn: "熊本", snEn: "Kumamoto", aka: ["熊本", "熊本機場"], only: ["TPE"] },
  { code: "KOJ", label: "鹿兒島", labelEn: "Kagoshima", nameEn: "Kagoshima Airport", name: "鹿兒島機場", city: "鹿兒島", lat: 31.803, lon: 130.719, tn: "鹿兒島", sn: "鹿兒島", snEn: "Kagoshima", aka: ["鹿兒島", "鹿兒島機場"], only: ["TPE"] },
  { code: "KMQ", label: "小松（金澤）", labelEn: "Komatsu (Kanazawa)", nameEn: "Komatsu Airport", name: "小松機場", city: "金澤", lat: 36.393, lon: 136.407, tn: "小松（金澤）", sn: "小松", snEn: "Komatsu", aka: ["金澤", "小松機場"], only: ["TPE"], blurb: "金澤所在的石川縣，國際線機場是小松機場（KMQ），「飛金澤」查的就是這頁。", blurbEn: "The airport for Kanazawa (Ishikawa Prefecture) is Komatsu Airport (KMQ), so a flight to Kanazawa is this page." },
  { code: "OKJ", label: "岡山", labelEn: "Okayama", nameEn: "Okayama Airport", name: "岡山機場", city: "岡山", lat: 34.757, lon: 133.855, tn: "岡山", sn: "岡山", snEn: "Okayama", aka: ["岡山", "岡山機場"], only: ["TPE"] },
  { code: "TAK", label: "高松", labelEn: "Takamatsu", nameEn: "Takamatsu Airport", name: "高松機場", city: "高松", lat: 34.215, lon: 134.015, tn: "高松（四國）", sn: "高松", snEn: "Takamatsu", aka: ["高松", "四國", "高松機場"], only: ["TPE"] },
  { code: "HKD", label: "函館", labelEn: "Hakodate", nameEn: "Hakodate Airport", name: "函館機場", city: "函館", lat: 41.77, lon: 140.822, tn: "函館（北海道）", sn: "函館", snEn: "Hakodate", aka: ["函館", "北海道", "函館機場"], only: ["TPE"], blurb: "函館機場（HKD）在北海道南部；北海道最大的機場是新千歲（CTS，札幌）。", blurbEn: "Hakodate Airport (HKD) is in southern Hokkaido; the biggest airport in Hokkaido is New Chitose (CTS, Sapporo)." },
  { code: "AKJ", label: "旭川", labelEn: "Asahikawa", nameEn: "Asahikawa Airport", name: "旭川機場", city: "旭川", lat: 43.671, lon: 142.447, tn: "旭川（北海道）", sn: "旭川", snEn: "Asahikawa", aka: ["旭川", "北海道", "旭川機場"], only: ["TPE"], blurb: "旭川機場（AKJ）在北海道中北部；北海道最大的機場是新千歲（CTS，札幌）。", blurbEn: "Asahikawa Airport (AKJ) serves central-northern Hokkaido; the biggest airport in Hokkaido is New Chitose (CTS, Sapporo)." },
  { code: "TOY", label: "富山", labelEn: "Toyama", nameEn: "Toyama Airport", name: "富山機場", city: "富山", lat: 36.648, lon: 137.187, tn: "富山", sn: "富山", snEn: "Toyama", aka: ["富山", "富山機場"], only: ["TPE"] },
  // 2026-12-15：日本天氣頁擴城（TDX 表定有桃園直飛的五個機場，座標取自 public/data/airports.json），只有桃園出發
  { code: "YGJ", label: "米子", labelEn: "Yonago", nameEn: "Yonago Kitaro Airport", name: "米子鬼太郎機場", city: "米子", lat: 35.492, lon: 133.236, tn: "米子（鳥取）", sn: "米子", snEn: "Yonago", aka: ["米子", "鳥取", "米子機場", "米子鬼太郎機場"], only: ["TPE"] },
  { code: "KMI", label: "宮崎", labelEn: "Miyazaki", nameEn: "Miyazaki Airport", name: "宮崎機場", city: "宮崎", lat: 31.877, lon: 131.449, tn: "宮崎", sn: "宮崎", snEn: "Miyazaki", aka: ["宮崎", "宮崎機場"], only: ["TPE"] },
  { code: "HSG", label: "佐賀", labelEn: "Saga", nameEn: "Saga Airport", name: "佐賀機場", city: "佐賀", lat: 33.15, lon: 130.302, tn: "佐賀", sn: "佐賀", snEn: "Saga", aka: ["佐賀", "佐賀機場"], only: ["TPE"] },
  { code: "MYJ", label: "愛媛松山", labelEn: "Matsuyama", nameEn: "Matsuyama Airport", name: "愛媛松山機場", city: "愛媛松山", lat: 33.827, lon: 132.7, tn: "愛媛松山（四國）", sn: "愛媛松山", snEn: "Matsuyama", aka: ["愛媛松山", "愛媛", "四國", "愛媛松山機場"], only: ["TPE"] },
  { code: "KIJ", label: "新潟", labelEn: "Niigata", nameEn: "Niigata Airport", name: "新潟機場", city: "新潟", lat: 37.954, lon: 139.112, tn: "新潟", sn: "新潟", snEn: "Niigata", aka: ["新潟", "新潟機場"], only: ["TPE"] },
];

/** 一個直飛班號（TDX 表定）：weekly＝每週平均幾班、time＝最常見的起降時間、days＝週幾飛（依語言） */
export type RouteFlightInfo = { code: string; airline: string | null; src: "tdx"; weekly: number; dep: string; arr: string; days: string; codeshare: string[] };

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
  /** 頁面 H1：標題直接給答案（2026-12-02） */
  h1: string;
  description: string;
  answer: string;
  /** 時差說明：日本比台灣快 1 小時（兩邊都沒有夏令時間） */
  zone: string;
  flights: RouteFlightInfo[];
  /** 班表（TDX）的實際飛行時間，分鐘（兩個方向都算，不管這頁是去程還是回程）：out＝台灣→日本、back＝日本→台灣；沒有直飛班次＝null（2026-12-12） */
  block: { out: number | null; back: number | null };
  /** 小港看板有這條航線的班次（頁面有時刻表） */
  board: boolean;
  /**
   * 這個方向的班表摘要（TDX 表定，2026-12-14 CTR 換方向）：沒有直飛班次或算不出飛行時間＝null。
   * min＝這個方向的班表飛行時間（分鐘）、other＝反方向（可能 null）；first／last＝最早／最晚起飛的班號（每週至少 1 班的才算）；
   * deps＝不重複的起飛時間（當地，由早到晚）；night＝有 22:00～04:59 起飛的班次
   */
  sched: { min: number; other: number | null; weekly: number; airlines: number; first: string; last: string; deps: string[]; night: boolean } | null;
  /** 頁面上「多久」的答案：有班表用班表時間，沒有用粗估（＝time） */
  flightTime: string;
  /** 常見問答（頁面底部＋FAQPage JSON-LD）：數字都是算出來的，沒有資料的照實說 */
  faq: FaqEntry[];
  /** 英文版（2026-12-02）：同一條航線的英文文案，航空公司名也是英文；中文版欄位不動 */
  en: { title: string; h1: string; description: string; answer: string; zone: string; time: string; flightTime: string; flights: RouteFlightInfo[]; faq: FaqEntry[] };
  /** 日文版（2026-12-02）：日本發の路線頁だけ使う。文案は popular-routes-ja.ts の routeJa() */
  ja: { time: string };
};

const nf = new Intl.NumberFormat("en-US");
const round10 = roundDist; // 距離寫到十位，避免假精準
/** 英文標題用的短寫法：3h 20m（跟 hm() 同一個四捨五入） */
export const hmShortEn = (h: number) => {
  const t = Math.round(h * 60);
  return `${Math.floor(t / 60)}h ${t % 60}m`;
};

/** 有「機場到市區」頁的日本機場（features/airport-to-city 的 AIRPORT_SLUGS＝小寫代碼；popular-routes.test.ts 檢查兩邊一致） */
export const CITY_AIRPORTS = new Set(["FUK", "NRT", "HND", "KIX", "NGO", "CTS", "OKA"]);

/** 標題寬度：全形字算 1、半形（數字、空白、英文）算 0.5（Google 標題看像素寬度，中文約 32 個全形字） */
export const titleWidth = (t: string) => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 0x2e80 ? 0.5 : 1), 0);

/** 依序挑第一個不超過上限的標題；都太長就用最後一個（最短的） */
export const fitTitle = (max: number, candidates: string[], width = titleWidth) => candidates.find((t) => width(t) <= max) ?? candidates.at(-1)!;

/** 航空公司依每週班次加總由多到少（同一家多個班號要加起來，不是看單一班號）；同班次照起飛時間先後 */
export function rankAirlines(l: { airline: string | null; weekly: number }[]): string[] {
  const sum = new Map<string, number>();
  for (const x of l) if (x.airline) sum.set(x.airline, (sum.get(x.airline) ?? 0) + x.weekly);
  return [...sum].toSorted((a, b) => b[1] - a[1]).map(([n]) => n);
}

/** 總表頁（/tools/airport-distance）的 metadata 用：桃園出發幾條代表航線的時間與距離，同一份 routeInfo()。 */
export function hubHighlights() {
  const pick = (to: string) => routeInfo(routeSlug("TPE", to))!;
  const [fuk, nrt, kix, cts] = [pick("FUK"), pick("NRT"), pick("KIX"), pick("CTS")];
  return { fuk, nrt, kix, cts };
}

/** 「台北（桃園，TPE）」「福岡（FUK）」：括號已經有了就把代碼塞進同一組括號，不要變成兩組 */
export const withCode = (a: RouteAirport) => (a.label.includes("（") ? a.label.replace("）", `，${a.code}）`) : `${a.label}（${a.code}）`);

/** 英文版的「台北（桃園，TPE）」→ "Taipei (Taoyuan, TPE)" */
export const withCodeEn = (a: RouteAirport) => (a.labelEn.includes("(") ? a.labelEn.replace(")", `, ${a.code})`) : `${a.labelEn} (${a.code})`);

export const routeSlug = (from: string, to: string) => `${from.toLowerCase()}-${to.toLowerCase()}`;

/** 這個台灣機場出發有沒有飛這個日本機場的頁（新增的日本地方機場只有桃園） */
const served = (o: RouteAirport, d: RouteAirport) => !d.only || d.only.includes(o.code);

/** 去程（台灣→日本）＋回程（日本→台灣），共 90 條 */
export function allRouteSlugs(): string[] {
  return ORIGINS.flatMap((o) => DESTINATIONS.filter((d) => served(o, d)).flatMap((d) => [routeSlug(o.code, d.code), routeSlug(d.code, o.code)]));
}

/** 台灣⇄日本的所有航線頁：每個台灣機場可以去哪些日本機場（互相連結、主工具頁的熱門航線清單用） */
export const destinationsOf = (o: RouteAirport) => DESTINATIONS.filter((d) => served(o, d));
export const originsOf = (d: RouteAirport) => ORIGINS.filter((o) => served(o, d));

const jpOf = (a: RouteAirport, b: RouteAirport) => (DESTINATIONS.includes(a) ? a : b);

export function routeInfo(slug: string): RouteInfo | null {
  const parts = slug.toUpperCase().split("-");
  if (parts.length !== 2 || slug !== slug.toLowerCase()) return null;
  const [f, t] = parts;
  let from: RouteAirport | undefined, to: RouteAirport | undefined;
  let inbound = false;
  if ((from = ORIGINS.find((o) => o.code === f)) && (to = DESTINATIONS.find((d) => d.code === t))) inbound = false;
  else if ((from = DESTINATIONS.find((d) => d.code === f)) && (to = ORIGINS.find((o) => o.code === t))) inbound = true;
  else return null;
  if (!(inbound ? served(to, from) : served(from, to))) return null;
  const km = greatCircleKm(from, to);
  const hours = flightHours(km);
  const hmZh = hm(hours);
  const hmEn = hm(hours, "en");
  const time = `約 ${hmZh}`;
  const kmText = nf.format(round10(km));
  const miText = nf.format(round10(kmToMiles(km)));
  const zone = "日本時間比台灣快 1 小時（兩地都沒有夏令時間）";
  const rawSched = scheduledFlights(`${from.code}-${to.code}`);
  const mk = (lang: "zh" | "en"): RouteFlightInfo[] =>
    rawSched.map((x) => ({ code: x.code, airline: airlineOf(x.code, lang), src: "tdx", weekly: x.perWeek, dep: x.times[0].dep, arr: x.times[0].arr, days: daysLabel(x.days, lang), codeshare: x.codeshare }));
  const flights = mk("zh");
  // 去程（台灣→日本）、回程（日本→台灣）各自用班表算：回程比去程多約 50 分鐘（GSC：「日本→台灣」字群 71 字，粗估對這個方向是錯的）
  const tw0 = inbound ? to : from;
  const jp0 = inbound ? from : to;
  const block = { out: scheduledBlockMinutes(`${tw0.code}-${jp0.code}`, false), back: scheduledBlockMinutes(`${jp0.code}-${tw0.code}`, true) };
  const airlineNames = rankAirlines(flights);
  // 2026-12-14 CTR 換方向（ctr-review 三輪改標題 0.61% → 0.64%，等於沒差）：Google 搜尋結果自己就顯示飛行時間
  // （實測「桃園飛福岡多久」：AI 摘要寫 2 小時 10～45 分＋時差＋到市區，下面還有「飛行時間 2 小時 15 分」卡片），title 再寫時間沒有點進來的理由。
  // 改寫搜尋結果沒有的：每週幾班、幾點起飛幾點到（TDX 表定）。時間改用這個方向的班表中位數，沒有直飛才用距離粗估。
  const schedMin = inbound ? block.back : block.out;
  const regular = flights.filter((x) => x.weekly >= 1);
  const sched =
    regular.length && schedMin !== null
      ? {
          min: schedMin,
          other: inbound ? block.out : block.back,
          weekly: flights.reduce((n, x) => n + x.weekly, 0),
          airlines: airlineNames.length,
          first: regular[0].code,
          last: regular.at(-1)!.code,
          deps: [...new Set(regular.map((x) => x.dep))],
          night: regular.some((x) => x.dep < "05:00" || x.dep >= "22:00"),
        }
      : null;
  const flightTime = sched ? `約 ${hm(sched.min / 60)}` : time;
  const flightTimeEn = sched ? `about ${hm(sched.min / 60, "en")}` : `about ${hmEn}`;
  // 起飛時間範圍：班次少（≤2 個時間）就全列，例「00:10、20:55」（桃園飛羽田只有深夜班，一眼看得出來）
  const depRange = (sep: string, and: string) => (!sched ? "" : sched.deps.length <= 2 ? sched.deps.join(and) : `${sched.deps[0]}${sep}${sched.deps.at(-1)}`);
  const fl = (code: string, l: RouteFlightInfo[]) => l.find((x) => x.code === code)!;
  const otherDir = inbound ? "去程" : "回程";
  // 小港看板有資料的航線（高雄出發／抵達）頁面上有時刻表，標題照「X飛Y時刻表」的搜尋寫法
  // （時刻表本身讀小港看板記錄，所以只有高雄端、看板有出現過的日本機場才有）
  const khhEnd = inbound ? to.code === "KHH" : from.code === "KHH";
  const board = flights.length > 0 && khhEnd && (jpOf(from, to).code in BOARD_PLACES);
  // 英文版文案
  const timeEn = `about ${hmEn}`;
  const answer = `${withCode(from)}到${withCode(to)}的直線距離約 ${kmText} 公里（${miText} 英里），${sched ? "班表上" : ""}飛行${flightTime}。`;
  const answerEn = `The straight-line distance from ${withCodeEn(from)} to ${withCodeEn(to)} is about ${kmText} km (${miText} miles), and the flight takes ${flightTimeEn}${sched ? " on the timetable" : ""}.`;
  const zoneEn = "Japan is 1 hour ahead of Taiwan (neither has daylight saving time)";
  const flightsEn = mk("en");
  const airlineNamesEn = rankAirlines(flightsEn);

  // 往日本是往東（通常順風、較快），回台灣是往西（通常逆風、較久）。數字是同一套粗估，不編造實測時間
  const windZh = inbound ? "這個方向是往台灣（往西），通常逆風，實際會比反方向久一些" : "這個方向是往日本（往東），通常順風，實際會比回程快一些";
  const windEn = inbound ? "This direction is westbound to Taiwan, usually against the wind and so a bit slower in practice than the opposite direction" : "This direction is eastbound to Japan, usually with a tailwind and so a bit faster in practice than the return";
  const sn = (a: RouteAirport) => a.sn;
  const snEn = (a: RouteAirport) => a.snEn;
  const tnEn = (a: RouteAirport) => a.labelEn;
  // 英文城市名：labelEn 的括號前面（Taipei (Taoyuan)→Taipei）；小松的城市是金澤
  // 說明裡城市名跟機場名一起寫（Taipei Taoyuan、Tokyo Narita），搜尋字會被粗體標出來
  const aptEn = (a: RouteAirport) => (a.snEn.includes(cityEn(a)) ? a.snEn : `${cityEn(a)} ${a.snEn}`);
  const cityEn = (a: RouteAirport) => (a.code === "KMQ" ? "Kanazawa" : a.labelEn.replace(/\s*\(.*$/, ""));
  const jp = inbound ? from : to; // 日本那一端
  const tw = inbound ? to : from;
  const jpTitle = jp.city && !jp.sn.includes(jp.city) ? `${jp.city}（${jp.sn}）` : jp.sn;

  // 2026-12-02 流量第二輪：排名已在前 11 名卻沒人點，標題把「距離」放進去（搜「台北東京距離」的人），飛行時間放在說明開頭
  // 2026-12-05 答案先行：<title> 用搜尋者的短說法（桃園飛成田多久），城市別名（台北、東京）放 description 跟 H1；數字都是上面算出來的
  // 2026-12-08 Search Console：大家搜「桃園飛大阪多久」（城市名），標題只有「關西」對不上 → 日本端寫「城市（機場）」
  const routeZh = inbound ? `${jpTitle}飛${tw.sn}` : `${tw.sn}飛${jpTitle}`;
  // 有班表：「桃園飛福岡多久？約 2 小時 15 分｜每週 58 班・06:45～16:25 起飛」；太長就退一格（Google 標題約 32 個全形字）
  const title = sched
    ? fitTitle(32, [
        `${routeZh}多久？${flightTime}｜每週 ${sched.weekly} 班・${depRange("～", "、")} 起飛`,
        `${routeZh}多久？${flightTime}｜${depRange("～", "、")} 起飛`,
        `${routeZh}多久？${flightTime}｜每週 ${sched.weekly} 班直飛時刻`,
        `${routeZh}多久？${flightTime}｜每週 ${sched.weekly} 班`,
      ])
    : `${routeZh}多久？${time}｜直線 ${kmText} km${board ? "・時刻表" : ""}`;
  const h1 = `${from.tn}飛${to.tn}多久？${flightTime}`;
  const firstZh = sched ? fl(sched.first, flights) : null;
  const lastZh = sched ? fl(sched.last, flights) : null;
  const description = sched
    ? `直飛每週 ${sched.weekly} 班、${sched.airlines} 家航空（${airlineNames.slice(0, 3).join("、")}${sched.airlines > 3 ? "等" : ""}），` +
      (sched.first === sched.last ? `${firstZh!.dep} 起飛、${firstZh!.arr} 到（當地時間）。` : `最早 ${firstZh!.dep} 起飛 ${firstZh!.arr} 到、最晚 ${lastZh!.dep} 起飛（當地時間）。`) +
      `班表飛行${flightTime}${sched.other !== null ? `，${otherDir}約 ${hm(sched.other / 60)}` : ""}；日本快 1 小時，直線 ${kmText} 公里。`
    : `${from.tn}飛${to.tn}飛行時間${time}，直線距離約 ${kmText} 公里（${from.code}→${to.code}），日本比台灣快 1 小時。` +
      `${airlineNames.length ? `直飛：${airlineNames.slice(0, 3).join("、")}。` : "本站沒有直飛班次資料。"}` +
      `頁內有${board ? `${inbound ? "抵達" : "起飛"}時刻表、` : ""}常見問答和其他機場的飛行時間比較。`;

  // 常見問答：有數字的都由距離或班表算出；沒資料的照實說（不確定的不寫）
  // 頁面跟 FAQPage 只放前 3 題（ToolFaq），有班表時前 3 題＝多久（班表）、最早最晚幾點、哪些航空，都是搜尋結果沒有的
  const faq: FaqEntry[] = [
    sched
      ? { q: `${sn(from)}飛${sn(to)}要多久？`, a: `看班表約 ${hm(sched.min / 60)}${sched.other !== null ? `，${otherDir}約 ${hm(sched.other / 60)}` : ""}（交通部 TDX 航空表定：每個班號取最常見的起降時間、扣掉 1 小時時差，再取中位數）。用距離粗估是${time}（直線約 ${kmText} 公里，800 km/h 巡航加 30 分鐘起降）。實際依風向、航路與機型不同，以航空公司時刻表為準。` }
      : { q: `${sn(from)}飛${sn(to)}要多久？`, a: `粗估${time}：${from.name}（${from.code}）到${to.name}（${to.code}）直線距離約 ${kmText} 公里，用 800 km/h 巡航加 30 分鐘起降估算。實際依風向、航路與機型不同，以航空公司時刻表為準。` },
    ...(sched
      ? [
          {
            q: `${sn(from)}飛${sn(to)}最早、最晚幾點有班機？`,
            a:
              (sched.first === sched.last
                ? `看班表只有 1 個班號：${firstZh!.code}（${firstZh!.airline ?? "航空公司對照表沒有"}）${firstZh!.days} ${firstZh!.dep} 起飛、${firstZh!.arr} 抵達（當地時間）。`
                : `看班表（當地時間）：最早是 ${firstZh!.code}（${firstZh!.airline ?? "航空公司對照表沒有"}）${firstZh!.dep} 起飛、${firstZh!.arr} 抵達；最晚是 ${lastZh!.code}（${lastZh!.airline ?? "航空公司對照表沒有"}）${lastZh!.dep} 起飛、${lastZh!.arr} 抵達。`) +
              `${sched.night ? "有晚上 10 點後或清晨 5 點前起飛的班次。" : ""}每個班號的起降時刻和週幾飛列在「直飛航空與班號」。班表依季節調整，訂票前請以航空公司或機場官網為準。`,
          },
        ]
      : [{ q: `從${sn(to)}回${sn(from)}要多久？`, a: `距離相同，同樣粗估${time}。${windZh}；${to.sn}飛${from.sn}的頁面在「反方向」連結。` }]),
    { q: `${sn(from)}到${sn(to)}距離幾公里？`, a: `兩個機場的直線（大圓）距離約 ${kmText} 公里（${miText} 英里），實際航路會繞一點、略長。` },
    {
      q: `${sn(from)}飛${sn(to)}有直飛嗎？是哪些航空公司？`,
      a: flights.length
        ? `交通部 TDX 航空表定有直飛：${airlineNames.join("、")}（${flights.map((x) => x.code).join("、")}），合計每週約 ${flights.reduce((n, x) => n + x.weekly, 0)} 班。班表依季節調整，訂票前請以航空公司或機場官網為準。`
        : `本站沒有${from.code}到${to.code}的直飛班次資料，所以不列航空公司（不確定的不寫）。有沒有直飛、哪幾家，請查航空公司或機場官網。`,
    },
    ...(block.out !== null && block.back !== null
      ? [{ q: `${tw.sn}飛${jp.sn}和${jp.sn}飛${tw.sn}，班表上的飛行時間一樣嗎？`, a: `看班表：${tw.sn}飛${jp.sn}約 ${hm(block.out / 60)}、${jp.sn}飛${tw.sn}約 ${hm(block.back / 60)}（交通部 TDX 表定，每個班號取最常見的起降時間，已扣掉 1 小時時差，多個班號取中位數）。${block.back > block.out ? `回程多約 ${block.back - block.out} 分鐘（往西飛通常逆風），` : ""}所以直線距離一樣，班表上的時間不一樣。` }]
      : []),
    { q: `${tw.sn}飛${jp.sn}要調時差嗎？`, a: `日本比台灣快 1 小時，兩地都沒有夏令時間：台灣中午 12:00，日本是下午 1:00。` },
  ];
  // 台南、台中出發：搜「台南 成田」「台中飛福岡多久」的人真正想知道的是有沒有直飛（本站這兩個機場沒有班次資料，照實說）
  if (tw.code === "TNN" || tw.code === "RMQ") {
    faq.push({
      q: `${tw.sn}有直飛日本嗎？`,
      a: `本站沒有${tw.name}（${tw.code}）出發的日本直飛班次資料，所以不列航空公司（不確定的不寫）。${tw.sn}直飛日本的完整城市清單在「${tw.sn}直飛日本有哪些」總表；有資料的高雄、桃園航線也可以比較。訂票前請以航空公司或機場官網為準。`,
    });
  }
  // 有班表：第 3 題換成「哪些航空公司、每週幾班」（頁面與 FAQPage 只放前 3 題），距離往後移
  if (sched) [faq[2], faq[3]] = [faq[3], faq[2]];
  if (jp.blurb) faq.push({ q: `「${jp.aka.slice(0, 2).join("」「")}」是飛哪個機場？`, a: jp.blurb });
  if (tw.blurb) faq.push({ q: "台北有幾個機場？桃園跟松山差在哪？", a: tw.blurb });

  const firstEn = sched ? fl(sched.first, flightsEn) : null;
  const lastEn = sched ? fl(sched.last, flightsEn) : null;
  const otherDirEn = inbound ? "from Taiwan" : "return"; // 日本→台灣頁寫 outbound 會被讀反（Gemini 校對 2026-12-14）
  const noAirlineEn = "airline not in the lookup table";
  const faqEn: FaqEntry[] = [
    sched
      ? { q: `How long is the flight from ${tnEn(from)} to ${tnEn(to)}?`, a: `About ${hm(sched.min / 60, "en")} on the timetable${sched.other !== null ? ` (${otherDirEn}: about ${hm(sched.other / 60, "en")})` : ""}, from the MOTC TDX air schedule: each flight number's most common departure and arrival times, minus the 1-hour time difference, then the median. A rough distance estimate gives about ${hmEn} (${kmText} km at 800 km/h plus 30 minutes). Real flights vary with wind, routing and aircraft, so check the airline's timetable.` }
      : { q: `How long is the flight from ${tnEn(from)} to ${tnEn(to)}?`, a: `About ${hmEn} by a rough estimate: ${from.nameEn} (${from.code}) to ${to.nameEn} (${to.code}) is about ${kmText} km in a straight line, at 800 km/h plus 30 minutes for takeoff and landing. Real flights vary with wind, routing and aircraft, so check the airline's timetable.` },
    ...(sched
      ? [
          {
            q: `What are the earliest and latest flights from ${snEn(from)} to ${snEn(to)}?`,
            a:
              (sched.first === sched.last
                ? `The timetable has one flight number: ${firstEn!.code} (${firstEn!.airline ?? noAirlineEn}), ${firstEn!.days}, departing ${firstEn!.dep} and arriving ${firstEn!.arr} (local times).`
                : `On the timetable (local times), the earliest is ${firstEn!.code} (${firstEn!.airline ?? noAirlineEn}), departing ${firstEn!.dep} and arriving ${firstEn!.arr}; the latest is ${lastEn!.code} (${lastEn!.airline ?? noAirlineEn}), departing ${lastEn!.dep} and arriving ${lastEn!.arr}.`) +
              ` ${sched.night ? "Some flights leave after 10 pm or before 5 am. " : ""}Every flight number's times and days are listed under "Direct flights". Schedules change by season, so check the airline or airport website before booking.`,
          },
        ]
      : [{ q: `How long is the flight back from ${snEn(to)} to ${snEn(from)}?`, a: `The distance is the same, so the same rough estimate gives about ${hmEn}. ${windEn}.` }]),
    { q: `How far is ${snEn(from)} from ${snEn(to)} in km?`, a: `About ${kmText} km (${miText} miles) in a straight line between the two airports; actual flight paths are a little longer.` },
    {
      q: `Is there a direct flight from ${snEn(from)} to ${snEn(to)}, and which airlines fly it?`,
      a: flightsEn.length
        ? `Direct flights in the MOTC TDX air timetable: ${airlineNamesEn.join(", ")} (${flightsEn.map((x) => x.code).join(", ")}), about ${flightsEn.reduce((n, x) => n + x.weekly, 0)} flights a week in total. Schedules change by season, so check the airline or airport website before booking.`
        : `This site has no direct-flight data for ${from.code} to ${to.code}, so no airlines are listed (nothing uncertain is written down). Check the airline or airport website for whether a direct flight exists.`,
    },
    ...(block.out !== null && block.back !== null
      ? [{ q: `Is the scheduled flight time the same each way between ${tw.snEn} and ${jp.snEn}?`, a: `On the timetable, ${tw.snEn} to ${jp.snEn} takes about ${hm(block.out / 60, "en")} and ${jp.snEn} to ${tw.snEn} about ${hm(block.back / 60, "en")} (MOTC TDX schedule: each flight number's most common departure and arrival times, with the 1-hour time difference removed, then the median across flight numbers). ${block.back > block.out ? `The return is about ${block.back - block.out} minutes longer (flying west is usually into the wind), ` : ""}so the distance is the same but the scheduled time is not.` }]
      : []),
    { q: `Is there a time difference between Taiwan and Japan?`, a: `Yes: Japan is 1 hour ahead of Taiwan, and neither has daylight saving time, so 12:00 noon in Taiwan is 1:00 pm in Japan.` },
  ];
  if (tw.code === "TNN" || tw.code === "RMQ") {
    faqEn.push({
      q: `Are there direct flights from ${tw.snEn} to Japan?`,
      a: `This site has no direct-flight data for ${tw.nameEn} (${tw.code}), so no airlines are listed (nothing uncertain is written down). The full city list is on the "direct flights from ${tw.snEn} to Japan" page; routes from Kaohsiung and Taoyuan, which have data, are worth comparing. Check the airline or airport website before booking.`,
    });
  }
  if (sched) [faqEn[2], faqEn[3]] = [faqEn[3], faqEn[2]];
  if (jp.blurbEn) faqEn.push({ q: `Which airport is "${jp.snEn}" (${jp.code})?`, a: jp.blurbEn });
  if (tw.blurbEn) faqEn.push({ q: `Which Taipei airport should I use, Taoyuan or Songshan?`, a: tw.blurbEn });

  return {
    slug: routeSlug(from.code, to.code),
    from,
    to,
    inbound,
    km,
    miles: kmToMiles(km),
    hours,
    time,
    title,
    h1,
    description,
    answer,
    zone,
    flights,
    block,
    board,
    sched,
    flightTime,
    ja: { time: `約${hm(hours, "ja")}` },
    faq,
    en: {
      // 2026-12-08 Search Console：英文搜尋全是城市名（taipei to osaka flight time、tokyo to taipei），沒人搜 Taoyuan／Narita → 標題用城市名＋機場代碼（代碼分辨成田／羽田）
      // 2026-12-14：有班表的寫班表時間＋每週班次（搜尋結果沒有的），沒有的照舊寫粗估＋距離
      title: sched
        ? fitTitle(70, [
            `${cityEn(from)} to ${cityEn(to)} flight time (${from.code}-${to.code}): ~${hmShortEn(sched.min / 60)} | ${sched.weekly} flights/wk, ${depRange("–", " & ")}`,
            `${cityEn(from)} to ${cityEn(to)} flight time (${from.code}-${to.code}): ~${hmShortEn(sched.min / 60)} | departs ${depRange("–", " & ")}`,
            `${cityEn(from)} to ${cityEn(to)} flight time (${from.code}-${to.code}): ~${hmShortEn(sched.min / 60)} | ${sched.weekly} direct/wk`,
            `${cityEn(from)} to ${cityEn(to)} flight time (${from.code}-${to.code}): ~${hmShortEn(sched.min / 60)}`,
          ], (t) => t.length)
        : `${cityEn(from)} to ${cityEn(to)} flight time (${from.code}-${to.code}): ~${hmShortEn(hours)} | ${kmText} km`,
      h1: `How long is the flight from ${from.labelEn} to ${to.labelEn}? ${flightTimeEn[0].toUpperCase()}${flightTimeEn.slice(1)}`,
      description: sched
        ? `${sched.weekly} direct flights a week, ${sched.airlines} airline${sched.airlines === 1 ? "" : "s"} (${airlineNamesEn.slice(0, 2).join(", ")}${sched.airlines > 2 ? "…" : ""}). ` +
          (sched.first === sched.last ? `Departs ${firstEn!.dep}, lands ${firstEn!.arr} (local). ` : `First ${firstEn!.dep}, lands ${firstEn!.arr}; last ${lastEn!.dep} (local). `) +
          `Scheduled ~${hmShortEn(sched.min / 60)}${sched.other !== null ? `, ${otherDirEn} ~${hmShortEn(sched.other / 60)}` : ""}. Japan +1h. ${kmText} km.`
        : `Flight time from ${aptEn(from)} (${from.code}) to ${aptEn(to)} (${to.code}): about ${hmShortEn(hours)} (${kmText} km). Japan is 1 hour ahead. ` +
          `${airlineNamesEn.length ? `Direct flights: ${airlineNamesEn.slice(0, 2).join(", ")}.` : "No direct-flight data on this site."} ` +
          `${board ? "Timetable, FAQ" : "FAQ"}, airport comparison.`,
      answer: answerEn,
      zone: zoneEn,
      time: timeEn,
      flightTime: flightTimeEn,
      flights: flightsEn,
      faq: faqEn,
    },
  };
}

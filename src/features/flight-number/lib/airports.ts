// 班號查詢用的機場名稱與時區（2026-12-10）。範圍＝交通部 TDX 台日航線班表出現的 37 個機場（public/air-schedule/tw-jp.json）。
// 台灣 UTC+8、日本 UTC+9，兩邊都沒有夏令時間，所以時差固定 1 小時，不用時區資料庫。
// 名稱跟 features/airport-distance/lib/popular-routes.ts 的 label 一致；那份只有 17 個日本機場，這裡的比較全（含石垣、青森、秋田…），所以另放一份。

export type AirportInfo = { zh: string; en: string; tz: "Asia/Taipei" | "Asia/Tokyo" };

const TW = "Asia/Taipei" as const;
const JP = "Asia/Tokyo" as const;
const a = (zh: string, en: string, tz: AirportInfo["tz"] = JP): AirportInfo => ({ zh, en, tz });

export const AIRPORTS: Record<string, AirportInfo> = {
  // 台灣
  TPE: a("台北（桃園）", "Taipei (Taoyuan)", TW),
  TSA: a("台北（松山）", "Taipei (Songshan)", TW),
  KHH: a("高雄", "Kaohsiung", TW),
  RMQ: a("台中", "Taichung", TW),
  TNN: a("台南", "Tainan", TW),
  // 日本
  AOJ: a("青森", "Aomori"),
  AXT: a("秋田", "Akita"),
  CTS: a("札幌（新千歲）", "Sapporo (New Chitose)"),
  FKS: a("福島", "Fukushima"),
  FUK: a("福岡", "Fukuoka"),
  HIJ: a("廣島", "Hiroshima"),
  HKD: a("函館", "Hakodate"),
  HNA: a("花卷", "Hanamaki"),
  HND: a("東京（羽田）", "Tokyo (Haneda)"),
  HSG: a("佐賀", "Saga"),
  ISG: a("石垣", "Ishigaki"),
  KCZ: a("高知", "Kochi"),
  KIJ: a("新潟", "Niigata"),
  KIX: a("大阪（關西）", "Osaka (Kansai)"),
  KKJ: a("北九州", "Kitakyushu"),
  KMI: a("宮崎", "Miyazaki"),
  KMJ: a("熊本", "Kumamoto"),
  KMQ: a("小松（金澤）", "Komatsu (Kanazawa)"),
  KOJ: a("鹿兒島", "Kagoshima"),
  KUH: a("釧路", "Kushiro"),
  MYJ: a("松山（愛媛）", "Matsuyama (Ehime)"),
  NGO: a("名古屋（中部）", "Nagoya (Chubu)"),
  NRT: a("東京（成田）", "Tokyo (Narita)"),
  OIT: a("大分", "Oita"),
  OKA: a("沖繩（那霸）", "Okinawa (Naha)"),
  OKJ: a("岡山", "Okayama"),
  SDJ: a("仙台", "Sendai"),
  SHI: a("下地島（宮古）", "Shimojishima (Miyako)"),
  TAK: a("高松", "Takamatsu"),
  TOY: a("富山", "Toyama"),
  UKB: a("神戶", "Kobe"),
  YGJ: a("米子", "Yonago"),
};

export const airportName = (code: string, en: boolean): string => {
  const x = AIRPORTS[code];
  return x ? (en ? x.en : x.zh) : code;
};

/** 這個機場的 UTC 偏移（小時）；表定資料之外的代碼當日本（本功能的航線一端一定在台灣或日本） */
export const utcOffset = (code: string): 8 | 9 => (AIRPORTS[code]?.tz === TW ? 8 : 9);
/** 時區名稱（算「今天是幾月幾日、星期幾」用） */
export const zoneOf = (code: string): AirportInfo["tz"] => AIRPORTS[code]?.tz ?? JP;

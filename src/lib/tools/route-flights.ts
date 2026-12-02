// 航線頁的「直飛班次」資料（2026-12-01，TODO「流量：航線頁照實際搜尋字擴充」）。
// 原則：只寫查得到出處的班號，查不到就不寫；沒有資料的航線頁照實說「本站沒有這條的班次資料」，不要靠記憶補。
// 出處兩種：
//   board＝高雄小港機場看板（政府開放資料，lib/travel/airport-board.ts），2026-11-25～12-01 七天裡實際出現過的班號
//          （data/airport-delays.json 的 place／dir／code 彙整；只收兩個方向各自出現過的主班號，不收聯營重複班號）
//   log  ＝本站 /flights 飛行紀錄（lib/travel/flights.ts）出現過的班號：證明這條航線有飛過，不代表今天還有
// 航空公司名稱是班號開頭的 IATA 航空公司代碼對照（BR＝長榮…），不是另外查的。

export type RouteFlight = { code: string; src: "board" | "log" };

/** 班號開頭的 IATA 航空公司代碼 → 中文名 */
const AIRLINES: Record<string, string> = {
  AK: "亞洲航空",
  BR: "長榮航空",
  CI: "中華航空",
  FD: "泰國亞洲航空",
  GK: "捷星日本",
  IT: "台灣虎航",
  MM: "樂桃航空",
  SL: "泰國獅子航空",
  TR: "酷航",
  UA: "聯合航空",
};

const AIRLINES_EN: Record<string, string> = {
  AK: "AirAsia",
  BR: "EVA Air",
  CI: "China Airlines",
  FD: "Thai AirAsia",
  GK: "Jetstar Japan",
  IT: "Tigerair Taiwan",
  MM: "Peach Aviation",
  SL: "Thai Lion Air",
  TR: "Scoot",
  UA: "United Airlines",
};

// 日文版（2026-12-02）
const AIRLINES_JA: Record<string, string> = {
  AK: "エアアジア",
  BR: "エバー航空",
  CI: "チャイナエアライン",
  FD: "タイ・エアアジア",
  GK: "ジェットスター・ジャパン",
  IT: "タイガーエア台湾",
  MM: "ピーチ・アビエーション",
  SL: "タイ・ライオン・エア",
  TR: "スクート",
  UA: "ユナイテッド航空",
};

export const airlineOf = (code: string, lang: "zh" | "en" | "ja" = "zh"): string | null => (lang === "ja" ? AIRLINES_JA : lang === "en" ? AIRLINES_EN : AIRLINES)[code.slice(0, 2)] ?? null;

const b = (...codes: string[]): RouteFlight[] => codes.map((code) => ({ code, src: "board" }));
const l = (...codes: string[]): RouteFlight[] => codes.map((code) => ({ code, src: "log" }));

/** key＝「出發-抵達」大寫 IATA。沒列的組合＝本站沒有這條航線的班次資料（不等於沒有直飛） */
export const ROUTE_FLIGHTS: Record<string, RouteFlight[]> = {
  "KHH-NRT": b("BR108", "CI102", "CI126", "FD234", "GK18", "IT280", "UA838"),
  "NRT-KHH": b("BR107", "CI103", "CI127", "FD235", "GK17", "IT281", "UA837"),
  "KHH-KIX": b("AK170", "BR148", "BR182", "CI166", "CI176", "IT284", "MM32"),
  "KIX-KHH": b("AK171", "BR147", "BR181", "CI167", "CI177", "IT285", "MM31"),
  "KHH-FUK": b("BR120", "CI138", "IT270"),
  "FUK-KHH": b("BR119", "CI139", "IT271"),
  "KHH-CTS": b("IT260", "SL392"),
  "CTS-KHH": b("IT261", "SL393"),
  "KHH-OKA": b("CI132", "IT288", "IT728", "SL390"),
  "OKA-KHH": b("CI133", "IT289", "IT729", "SL391"),
  "KHH-NGO": b("IT268"),
  "NGO-KHH": b("IT269"),
  // 桃園：只有 /flights 飛行紀錄出現過的班號（不是完整班表）
  "TPE-NRT": l("BR196", "GK12", "IT700"),
  "NRT-TPE": l("BR183", "TR899"),
  "TPE-FUK": l("IT720"),
  "TPE-OKA": l("BR112"),
  "KIX-TPE": l("BR177"),
  "HND-TPE": l("MM859"),
};

/** 「小港看板」那 7 天的區間，寫在頁面上 */
export const BOARD_PERIOD = "2026 年 11 月 25 日至 12 月 1 日";
export const BOARD_PERIOD_EN = "November 25 to December 1, 2026";
export const BOARD_PERIOD_JA = "2026年11月25日〜12月1日";

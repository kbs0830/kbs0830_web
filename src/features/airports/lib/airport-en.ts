import type { Flight } from "@/features/airports/lib/airport-board";

// 機場看板（/en/airports、/en/airports/khh）的英文對照（2026-12-02）。
// 看板資料是機場 API 直接給的：小港給中文狀態與城市名、福岡給日文漢字的國內線城市名——這裡用 IATA 代碼與狀態字串換成英文，
// 查不到的一律退回「IATA 代碼」或「–」，絕不原樣露出漢字／日文（英文頁看得到的地方不能有漢字，e2e/i18n.spec.ts 會擋）。
// 延誤原因（note，機場給的中文／日文原文）英文頁不顯示；表上沒有的狀態顯示「–」。

/** IATA 機場代碼 → 英文城市名（小港、福岡看板上會出現的；其他退回代碼本身） */
export const PLACE_EN: Record<string, string> = {
  // 台灣
  TPE: "Taipei / Taoyuan", TSA: "Taipei / Songshan", KHH: "Kaohsiung", RMQ: "Taichung", TXG: "Taichung", TNN: "Tainan", CYI: "Chiayi",
  MZG: "Penghu", KNH: "Kinmen", LZN: "Matsu / Nangan", MFK: "Matsu / Beigan", TTT: "Taitung", HUN: "Hualien", GNI: "Green Island", KYD: "Orchid Island", WOT: "Wang-an", HCN: "Hengchun",
  // 日本
  FUK: "Fukuoka", NRT: "Tokyo / Narita", HND: "Tokyo / Haneda", KIX: "Osaka / Kansai", ITM: "Osaka / Itami", UKB: "Kobe", NGO: "Nagoya", OKA: "Okinawa / Naha", ISG: "Ishigaki",
  CTS: "Sapporo / New Chitose", SDJ: "Sendai", KMJ: "Kumamoto", KOJ: "Kagoshima", TAK: "Takamatsu", HIJ: "Hiroshima", OKJ: "Okayama", MYJ: "Matsuyama", TOY: "Toyama",
  KMQ: "Komatsu", AOJ: "Aomori", NGS: "Nagasaki", KMI: "Miyazaki", OIT: "Oita", HSG: "Saga", UBJ: "Yamaguchi / Ube", IWK: "Iwakuni", FSZ: "Shizuoka", AKJ: "Asahikawa",
  HKD: "Hakodate", KUH: "Kushiro", MMB: "Memanbetsu", MMY: "Miyako", UEO: "Kumejima", TSJ: "Tsushima", IKI: "Iki", FUJ: "Goto / Fukue", TNE: "Tanegashima", KUM: "Yakushima",
  NKM: "Nagoya / Komaki", IBR: "Ibaraki", HNA: "Hanamaki", SYO: "Shonai", GAJ: "Yamagata", AXT: "Akita", TKS: "Tokushima", KCZ: "Kochi", TTJ: "Tottori", YGJ: "Yonago", IZO: "Izumo", NTQ: "Noto", KIJ: "Niigata", MSJ: "Misawa",
  // 韓國
  ICN: "Seoul / Incheon", GMP: "Seoul / Gimpo", PUS: "Busan", TAE: "Daegu", CJJ: "Cheongju", CJU: "Jeju",
  // 中國、港澳
  HKG: "Hong Kong", MFM: "Macau", PVG: "Shanghai / Pudong", SHA: "Shanghai / Hongqiao", PEK: "Beijing / Capital", PKX: "Beijing / Daxing", SZX: "Shenzhen", CAN: "Guangzhou", XMN: "Xiamen", FOC: "Fuzhou", HGH: "Hangzhou", NKG: "Nanjing", CTU: "Chengdu", TFU: "Chengdu / Tianfu", CKG: "Chongqing", WUH: "Wuhan", CSX: "Changsha", TAO: "Qingdao", TSN: "Tianjin", SHE: "Shenyang", DLC: "Dalian", KMG: "Kunming", HAK: "Haikou", SYX: "Sanya", NNG: "Nanning",
  // 東南亞
  BKK: "Bangkok / Suvarnabhumi", DMK: "Bangkok / Don Mueang", HKT: "Phuket", CNX: "Chiang Mai", SGN: "Ho Chi Minh City", HAN: "Hanoi", DAD: "Da Nang", CXR: "Nha Trang", PQC: "Phu Quoc", HPH: "Hai Phong",
  MNL: "Manila", CEB: "Cebu", CRK: "Clark", KUL: "Kuala Lumpur", PEN: "Penang", BKI: "Kota Kinabalu", SIN: "Singapore", DPS: "Bali", CGK: "Jakarta", REP: "Siem Reap", PNH: "Phnom Penh", RGN: "Yangon", VTE: "Vientiane",
  // 其他
  SFO: "San Francisco", LAX: "Los Angeles", SEA: "Seattle", IAH: "Houston", GUM: "Guam", SPN: "Saipan", DEL: "Delhi", DXB: "Dubai", DOH: "Doha", IST: "Istanbul",
};

/** 看板上的狀態（programs 轉好的中文，airport-board.ts 的 KHH_STATUS／FUK_STATUS）→ 英文 */
export const STATUS_EN: Record<string, string> = {
  已起飛: "Departed",
  已抵達: "Arrived",
  登機中: "Boarding",
  準時: "On time",
  延誤: "Delayed",
  取消: "Cancelled",
  行李提領中: "Baggage claim",
  來機晚到: "Late inbound aircraft",
  即將抵達: "Arriving soon",
  抵達中: "Arriving",
  報到結束: "Check-in closed",
  最後登機: "Final call",
  登機結束: "Gate closed",
  請往登機門: "Go to gate",
  報到中: "Check-in open",
  即將登機: "Boarding soon",
  時間變更: "New time",
  時間未定: "Time to be advised",
};

/** 看不到漢字、假名的字串（給英文頁當「原樣可以顯示」的判斷） */
const plain = (s: string) => !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s);

export function statusEn(status: string): string {
  return STATUS_EN[status] ?? (status && plain(status) ? status : "–");
}

/** 對方機場：用 IATA 代碼查英文，沒有就退回代碼，再沒有就 "–" */
export function placeEn(f: Pick<Flight, "placeCode" | "place">): string {
  return PLACE_EN[f.placeCode] ?? (f.placeCode || (f.place && plain(f.place) ? f.place : "–"));
}

/**
 * 中文航點名 → 英文：延誤記錄器、常飛航點只存了中文名稱，沒有代碼。
 * 用「今天看板上同一個名稱對到的代碼」查；今天沒有這個航點的退回 "Other destination"。
 */
export function zhPlaceToEn(flights: Flight[]): (zh: string) => string {
  const byZh = new Map(flights.map((f) => [f.place, placeEn(f)]));
  return (zh) => byZh.get(zh) ?? "Other destination";
}

/** 延誤原因（機場給的中文／日文原文）：英文頁只顯示本來就沒有漢字／假名的，其他不顯示 */
export function noteEn(note: string | null): string | null {
  return note && plain(note) ? note : null;
}

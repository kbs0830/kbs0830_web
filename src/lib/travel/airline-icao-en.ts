// 雷達收到的航空公司（ICAO 三碼）的英文名（2026-12-02，英文版 /en/flights、/en/radar 用）。
// 中文那份在 scripts/lib/radar.js 的 AIRLINE_NAMES（CommonJS、client 不能 import），兩份要一起加；
// airline-icao-en.test.ts 比對 key 一致、沒有漢字。不在表上的直接顯示三碼（跟中文一樣）。
export const AIRLINE_ICAO_EN: Record<string, string> = {
  CAL: "China Airlines", EVA: "EVA Air", SJX: "STARLUX Airlines", TTW: "Tigerair Taiwan", MDA: "Mandarin Airlines", UIA: "UNI Air",
  CPA: "Cathay Pacific", HKE: "HK Express", CRK: "Hong Kong Airlines",
  JAL: "Japan Airlines", ANA: "All Nippon Airways", APJ: "Peach", JJP: "Jetstar Japan", SKY: "Skymark Airlines",
  KAL: "Korean Air", AAR: "Asiana Airlines", JNA: "Jin Air", TWB: "T'way Air", JJA: "Jeju Air", ABL: "Air Busan",
  PAL: "Philippine Airlines", CEB: "Cebu Pacific", VJC: "VietJet Air", HVN: "Vietnam Airlines", THA: "Thai Airways",
  SIA: "Singapore Airlines", TGW: "Scoot", MAS: "Malaysia Airlines", AXM: "AirAsia",
  ESR: "Eastar Jet", AIQ: "Thai AirAsia", APG: "Philippines AirAsia", AMU: "Air Macau", RBA: "Royal Brunei Airlines", XAX: "AirAsia X",
  CES: "China Eastern", CSN: "China Southern", CCA: "Air China", CXA: "Xiamen Airlines",
  UAL: "United Airlines", DAL: "Delta Air Lines", AAL: "American Airlines",
  FDX: "FedEx", UPS: "UPS", GTI: "Atlas Air", CKS: "Kalitta Air",
  QTR: "Qatar Airways", UAE: "Emirates", THY: "Turkish Airlines", KLM: "KLM",
};

/** 雷達 API 給的 { code, name }：英文頁用英文名，查不到就顯示三碼 */
export const airlineIcaoName = (code: string, name: string, en: boolean) => (en ? (AIRLINE_ICAO_EN[code] ?? code) : name);

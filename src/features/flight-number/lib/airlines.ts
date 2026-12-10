// 班號開頭的 IATA 航空公司代碼 → 名稱（2026-12-10）。
// 表定班號有 17 家營運航空公司（跟 airport-distance/lib/route-flights.ts 同一批）；共掛班號（行銷班號）還有 20 幾家，另外小港看板上
// 還會出現香港、韓國、東南亞、中國的航空公司（只給看板記錄那種班號用）。名稱是自己維護的（TDX 的 Airline 端點名稱很亂，MM 會寫成 Euroatlantic Airways）。
// 查不到的不猜，畫面直接顯示代碼。

const AIRLINES: Record<string, [zh: string, en: string]> = {
  // 表定資料裡的營運航空公司
  "7G": ["星悅航空", "StarFlyer"], AK: ["亞洲航空", "AirAsia"], BR: ["長榮航空", "EVA Air"], CI: ["中華航空", "China Airlines"],
  CX: ["國泰航空", "Cathay Pacific"], FD: ["泰國亞洲航空", "Thai AirAsia"], GK: ["捷星日本", "Jetstar Japan"], IT: ["台灣虎航", "Tigerair Taiwan"],
  JL: ["日本航空", "Japan Airlines"], JX: ["星宇航空", "STARLUX Airlines"], MM: ["樂桃航空", "Peach Aviation"], NH: ["全日空", "ANA"],
  NU: ["日本越洋航空", "Japan Transocean Air"], SL: ["泰國獅子航空", "Thai Lion Air"], TR: ["酷航", "Scoot"], UA: ["聯合航空", "United Airlines"],
  VZ: ["泰越捷航空", "Thai VietJet Air"],
  // 共掛班號的行銷航空公司
  AA: ["美國航空", "American Airlines"], AC: ["加拿大航空", "Air Canada"], AE: ["華信航空", "Mandarin Airlines"], BI: ["汶萊皇家航空", "Royal Brunei Airlines"],
  EY: ["阿提哈德航空", "Etihad Airways"], KL: ["荷蘭皇家航空", "KLM"], LO: ["波蘭航空", "LOT Polish Airlines"], MH: ["馬來西亞航空", "Malaysia Airlines"],
  NZ: ["紐西蘭航空", "Air New Zealand"], QF: ["澳洲航空", "Qantas"], SQ: ["新加坡航空", "Singapore Airlines"], TG: ["泰國航空", "Thai Airways"], TK: ["土耳其航空", "Turkish Airlines"],
  // 小港看板上常見的其他航空公司
  B7: ["立榮航空", "UNI Air"], DA: ["德安航空", "Daily Air"], UO: ["香港快運", "HK Express"], HX: ["香港航空", "Hong Kong Airlines"], NX: ["澳門航空", "Air Macau"],
  VN: ["越南航空", "Vietnam Airlines"], VJ: ["越捷航空", "VietJet Air"], QH: ["越竹航空", "Bamboo Airways"], PR: ["菲律賓航空", "Philippine Airlines"],
  "5J": ["宿霧太平洋航空", "Cebu Pacific"], Z2: ["菲律賓亞洲航空", "AirAsia Philippines"], KE: ["大韓航空", "Korean Air"], OZ: ["韓亞航空", "Asiana Airlines"],
  "7C": ["濟州航空", "Jeju Air"], LJ: ["真航空", "Jin Air"], TW: ["德威航空", "T'way Air"], BX: ["釜山航空", "Air Busan"], ZE: ["易斯達航空", "Eastar Jet"],
  MU: ["中國東方航空", "China Eastern"], CZ: ["中國南方航空", "China Southern"], CA: ["中國國際航空", "Air China"], HO: ["吉祥航空", "Juneyao Air"],
  "9C": ["春秋航空", "Spring Airlines"], MF: ["廈門航空", "Xiamen Airlines"], "3U": ["四川航空", "Sichuan Airlines"], EU: ["成都航空", "Chengdu Airlines"],
};

/** 名稱；沒有這家就回 null（呼叫端顯示代碼） */
export function airlineName(iata: string, en: boolean): string | null {
  const x = AIRLINES[iata];
  return x ? (en ? x[1] : x[0]) : null;
}

export const knownAirlines = () => Object.keys(AIRLINES);

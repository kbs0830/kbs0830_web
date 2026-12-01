import type { Flight } from "@/lib/travel/airport-board";

// 自家雷達的呼號 ↔ 小港時刻表的班號（2026-12-01，使用者：「三個都修」）。
// 雷達收到的是無線電呼號（ICAO 三碼：CAL126、UIA8911），時刻表是旅客看的班號（IATA 兩碼：CI126、B78911）；
// 德安航空的呼號本來就是兩碼（DA7027），跟時刻表一樣。兩個用途：
//   1. 時刻表上「機場網站還寫準時、雷達已經看到它飛走」的班次標成已起飛／已抵達（/api/radar/idle）
//   2. adsbdb 查不到航線的國內離島線（德安 KHH↔七美／望安），用時刻表補航線跟航空公司名（/api/radar/live）
// 只放確定的對照；不在表上的就對不到，維持原本的顯示。

/** ICAO 航空公司代碼 → IATA（scripts/lib/radar.js 的 AIRLINE_NAMES 全部＋小港常見的幾家） */
const ICAO_IATA: Record<string, string> = {
  CAL: "CI", EVA: "BR", SJX: "JX", TTW: "IT", MDA: "AE", UIA: "B7",
  CPA: "CX", HKE: "UO", CRK: "HX", AMU: "NX", HGB: "HB",
  JAL: "JL", ANA: "NH", APJ: "MM", JJP: "GK", SKY: "BC",
  KAL: "KE", AAR: "OZ", JNA: "LJ", TWB: "TW", JJA: "7C", ABL: "BX", ESR: "ZE",
  PAL: "PR", CEB: "5J", APG: "Z2", VJC: "VJ", HVN: "VN", BAV: "QH", THA: "TG", TLM: "SL", AIQ: "FD",
  SIA: "SQ", TGW: "TR", MAS: "MH", AXM: "AK", XAX: "D7", BTK: "ID",
  CES: "MU", CSN: "CZ", CCA: "CA", CXA: "MF",
  UAL: "UA", DAL: "DL", AAL: "AA",
  FDX: "FX", UPS: "5X", GTI: "5Y", CKS: "K4",
  QTR: "QR", UAE: "EK", THY: "TK", KLM: "KL",
};

/** 雷達呼號 → 時刻表班號：CAL0126 → CI126、UIA8911 → B78911、DA7027 → DA7027；對不到回 null */
export function iataFlight(callsign: string): string | null {
  const m = callsign.trim().toUpperCase().match(/^([A-Z]{2,3})(\d{1,4})([A-Z]{0,2})$/);
  if (!m) return null;
  const pre = m[1].length === 2 ? m[1] : ICAO_IATA[m[1]];
  return pre ? `${pre}${Number(m[2])}${m[3]}` : null;
}

/** 時刻表班號 → 航班（主班號＋聯營班號都收） */
export function boardIndex(flights: Flight[] | null | undefined): Map<string, Flight> {
  const idx = new Map<string, Flight>();
  for (const f of flights ?? []) for (const c of [f.code, ...f.codeshares]) if (!idx.has(c)) idx.set(c, f);
  return idx;
}

type Ap = { i?: string; n: string; kn?: string };
/** 時刻表補出來的航線（給 /api/radar/live 的 rt）：一端一定是小港。沒有座標，所以畫面不畫進度條 */
export function boardRoute(f: Flight): { fi: string; o: Ap; d: Ap } {
  const tw = f.intl ? {} : { kn: "台灣" };
  const khh: Ap = { i: "KHH", n: "高雄", kn: "台灣" };
  const other: Ap = { ...(/^[A-Z]{3}$/.test(f.placeCode) ? { i: f.placeCode } : {}), n: f.place, ...tw };
  return f.dir === "dep" ? { fi: f.code, o: khh, d: other } : { fi: f.code, o: other, d: khh };
}

/** 雷達「剛剛經過」的一筆（scripts/lib/radar-live.js 的 track.recent）：最後一次被看到的時間、高度、地速 */
export type Seen = { f: string; t: number; al: number | null; sp: number | null };

const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/**
 * 機場網站沒更新的列：時間（預計／表定）已經過了 1 小時還寫「準時」。2026-12-01 實際看到 11:10 的 DA7025 到 14:27 還是「準時」，
 * 雷達的「剛剛經過」只留最近 60 筆、下午早就擠掉那筆紀錄，對不到。這種列不顯示（不猜它飛了沒）。延誤、登機中照舊顯示
 */
export function staleRow(f: Pick<Flight, "kind" | "sched" | "changed">, nowHm: string, mins = 60): boolean {
  return f.kind === "scheduled" && minutes(f.changed ?? f.sched) < minutes(nowHm) - mins;
}

/**
 * 時刻表的一列，雷達有沒有先看到它飛走／落地。seen：今天（台灣日期）的紀錄、已換成時刻表班號；seenHm：那筆紀錄的台灣時間 HH:MM。
 *   - 起飛：最後一次看到時已經離地（500 ft 以上；高度沒收到的，地速 100 kt 以上也算）。接收器在小港附近，看到小港出發的班次在空中就是飛了
 *   - 降落：最後一次看到時在地面附近（200 ft 以下、地速 80 kt 以下）＝落地滑行中
 * 另外要在表定時間前 90 分鐘以內，避免拿到同班號更早一趟的紀錄
 */
export function radarDone(row: { t: string; code: string }, dir: Flight["dir"], seen: Map<string, Seen & { hm: string }>): boolean {
  const s = seen.get(row.code);
  if (!s || minutes(s.hm) < minutes(row.t) - 90) return false;
  if (dir === "dep") return s.al != null ? s.al >= 500 : s.sp != null && s.sp >= 100;
  return s.al != null && s.al <= 200 && (s.sp == null || s.sp <= 80);
}

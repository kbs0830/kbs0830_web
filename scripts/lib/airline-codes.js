// @ts-check
// ICAO 航空公司三碼 ↔ IATA 兩碼、雷達呼號 → 時刻表班號（2026-12-03 從 src/features/airports/lib/board-match.ts 搬出來）。
// 搬出來的原因：每小時 CSV 的記錄器（scripts/lib/radar-flights.js，前門載入的純 JS）也要把架次對到小港時刻表，
// TS 這邊（board-match.ts）改成 import 這一份，不要再抄第二份。

/** ICAO 航空公司代碼 → IATA（scripts/lib/radar.js 的 AIRLINE_NAMES 全部＋小港常見的幾家） @type {Record<string, string>} */
const ICAO_IATA = {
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

/**
 * 雷達呼號 → 時刻表班號：CAL0126 → CI126、UIA8911 → B78911、DA7027 → DA7027；對不到回 null
 * @param {string} callsign @returns {string | null}
 */
function iataFlight(callsign) {
  const m = callsign.trim().toUpperCase().match(/^([A-Z]{2,3})(\d{1,4})([A-Z]{0,2})$/);
  if (!m) return null;
  const pre = m[1].length === 2 ? m[1] : ICAO_IATA[m[1]];
  return pre ? `${pre}${Number(m[2])}${m[3]}` : null;
}

module.exports = { ICAO_IATA, iataFlight };

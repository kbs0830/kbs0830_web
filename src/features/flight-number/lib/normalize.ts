import { iataFlight } from "@scripts/lib/airline-codes.js";

// 班號正規化（2026-12-10，新功能「班號查詢」）：把訪客打的各種寫法變成「對旅客的班號」（IATA 兩碼＋數字，去掉前導零）當比對用的鍵。
//   "CI 110"、"ci110"、"ＣＩ１１０"（全形）、"CI-0110"、"班號 CI110"、"CAL110"（雷達呼號）都是 CI110；
//   "B7 8689" → B78689、"7c 1234" → 7C1234（航空公司代碼可以含一個數字）。看不懂回 null，由呼叫端說「看不懂」。
// 鍵的格式跟 scripts/lib/radar-callsigns.js 的 flightKey、scripts/lib/airline-codes.js 的 iataFlight 一致（雷達索引、看板都用同一種鍵）。

export type ParsedFlight = {
  /** 比對用的鍵：IATA 兩碼＋班次數字（去前導零）＋0～2 個尾碼字母，例 CI110、B78689 */
  key: string;
  airline: string;
  num: number;
  suffix: string;
};

const SEPARATORS = /[\s\-_./·,，。、:：]/g;

function make(key: string): ParsedFlight | null {
  const m = key.match(/^([A-Z0-9]{2})(\d{1,4})([A-Z]{0,2})$/);
  if (!m) return null;
  return { key, airline: m[1], num: Number(m[2]), suffix: m[3] };
}

/** 已經去掉空白與連字號的一串字：ICAO 呼號（CAL110）或 IATA 班號（CI110） */
function parseCompact(c: string): ParsedFlight | null {
  if (/^[A-Z]{3}\d{1,4}[A-Z]{0,2}$/.test(c)) {
    const k = iataFlight(c);
    return k ? make(k) : null; // 對照表沒有的三碼（不是商用航班呼號）就不猜
  }
  const m = c.match(/^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/);
  if (!m || !/[A-Z]/.test(m[1])) return null; // 航空公司代碼至少一個字母（全數字的不是班號）
  return make(`${m[1]}${Number(m[2])}${m[3]}`);
}

export function parseFlightNumber(input: string): ParsedFlight | null {
  const s = input.normalize("NFKC").toUpperCase().slice(0, 60);
  const whole = parseCompact(s.replace(SEPARATORS, ""));
  if (whole) return whole;
  // 句子裡夾著班號（「班號 CI110」「flight ci 110 please」）：找第一個像班號的詞
  const re = /(?<![A-Z0-9])([A-Z]{3}|[A-Z0-9]{2})[\s-]*(\d{1,4}[A-Z]{0,2})(?![A-Z0-9])/g;
  for (const m of s.matchAll(re)) {
    const p = parseCompact(`${m[1]}${m[2]}`);
    if (p) return p;
  }
  return null;
}

/** 表定資料裡的班號（TDX 寫法，例 GK018）→ 同一種鍵；不像班號的原樣回傳 */
export const flightKey = (code: string): string => parseFlightNumber(code)?.key ?? code.toUpperCase();

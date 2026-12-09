import { STATIONS, TRAINS } from "@/features/thsr/lib/timetable";
import type { CityCode } from "./intercity-bus";

// 客運頁「跟高鐵比」用的高鐵最快表定時間（2026-12-03）：從高鐵時刻表（features/thsr/data/timetable.json，TDX 一般時刻表）算同一組起訖城市的站到站最快分鐘。
// 只在伺服器端用（時刻表 JSON 很大，不能進 client bundle）；算出來的小物件由 IntercityBusView 傳給 client。
// 沒有高鐵站的城市（桃園機場）不放；沒有票價資料，所以只比時間，不比錢。
const STATION_OF: Partial<Record<CityCode, number>> = { TPE: 1, NWT: 2, TYN: 3, TXG: 6, TNN: 10, KHH: 11 };

export interface RailTime {
  min: number;
  /** 高鐵站名（依語言），客運城市對應的是哪一站 */
  from: string;
  to: string;
}

/** a → b 的高鐵最快表定分鐘；兩端有一個沒高鐵站、或時刻表裡沒有這個方向，回 null */
export function railFastest(a: CityCode, b: CityCode, en: boolean): RailTime | null {
  const ia = STATION_OF[a];
  const ib = STATION_OF[b];
  if (ia === undefined || ib === undefined || ia === ib) return null;
  let best: number | null = null;
  for (const t of TRAINS) {
    const x = t.stops.findIndex((s) => s[0] === ia);
    const y = t.stops.findIndex((s) => s[0] === ib);
    if (x < 0 || y < 0 || x > y) continue;
    const m = t.stops[y][1] - t.stops[x][1];
    if (m > 0 && (best === null || m < best)) best = m;
  }
  if (best === null) return null;
  const name = (i: number) => (en ? STATIONS[i].en : STATIONS[i].zh);
  return { min: best, from: name(ia), to: name(ib) };
}

/** 全部城市對（"TPE>KHH"）的高鐵最快時間 */
export function railTable(en: boolean, codes: readonly CityCode[]): Record<string, RailTime> {
  const out: Record<string, RailTime> = {};
  for (const a of codes) for (const b of codes) {
    const r = railFastest(a, b, en);
    if (r) out[`${a}>${b}`] = r;
  }
  return out;
}

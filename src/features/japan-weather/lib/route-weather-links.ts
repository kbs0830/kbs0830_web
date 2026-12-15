import { DESTINATIONS, ORIGINS, routeInfo, routeSlug, type RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_JA } from "@/features/airport-distance/lib/popular-routes-ja";
import { hm } from "@/features/airport-distance/lib/flight-calc";
import type { JpCityId } from "@/shared/registry/weather-cities";
import type { Locale } from "@/shared/i18n/config";

// 航線頁 ⇄ 日本城市天氣頁的互連（2026-12-07 流量分析：進站拿到答案就走，49% 不到 10 秒）。
// 航線頁放「目的地現在天氣與這個月穿什麼」，天氣頁放「從台灣飛過去多久」。這裡只有靜態資料（班表是 build 時就有的 TDX 表定 JSON），
// 即時的天氣、匯率在 features/japan-weather/lib/route-cards.ts。沒有 server-only：純計算，單元測試直接呼叫。

/** 日本機場 → 有天氣頁的城市（京都沒有自己的機場，關西算大阪；東京成田、羽田都算東京）。沒有天氣頁的地方機場回 null */
const AIRPORT_CITY: Record<string, JpCityId> = { FUK: "fk", KIX: "osaka", NRT: "tokyo", HND: "tokyo", CTS: "sapporo", OKA: "naha", NGO: "nagoya", HIJ: "hiroshima", SDJ: "sendai", KMJ: "kumamoto", KOJ: "kagoshima", HKD: "hakodate", KMQ: "kanazawa", OKJ: "okayama", YGJ: "yonago", KMI: "miyazaki", HSG: "saga", TAK: "takamatsu", MYJ: "matsuyama", KIJ: "niigata" };
export const cityOfAirport = (code: string): JpCityId | null => AIRPORT_CITY[code] ?? null;

/** 城市降落的機場（京都 → 關西）；東京兩個 */
const CITY_AIRPORTS: Record<JpCityId, string[]> = { fk: ["FUK"], osaka: ["KIX"], kyoto: ["KIX"], tokyo: ["NRT", "HND"], sapporo: ["CTS"], naha: ["OKA"], nagoya: ["NGO"], hiroshima: ["HIJ"], sendai: ["SDJ"], kumamoto: ["KMJ"], kagoshima: ["KOJ"], hakodate: ["HKD"], kanazawa: ["KMQ"], okayama: ["OKJ"], yonago: ["YGJ"], miyazaki: ["KMI"], saga: ["HSG"], takamatsu: ["TAK"], matsuyama: ["MYJ"], niigata: ["KIJ"] };

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** 表定的實際飛行時間（分鐘）：每個班號最常見的起降時間（當地時間）換成同一時區再相減，取中位數。沒有直飛班次回 null。
 *  台灣→日本：日本快 1 小時，所以減 60；日本→台灣加 60。跨午夜加一天 */
export function scheduledMinutes(r: RouteInfo): number | null {
  const list = r.flights
    .map((f) => {
      let d = mins(f.arr) - mins(f.dep) + (r.inbound ? 60 : -60);
      if (d <= 0) d += 1440;
      return d;
    })
    .filter((d) => d > 30 && d < 600)
    .toSorted((a, b) => a - b);
  if (list.length === 0) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : Math.round((list[mid - 1] + list[mid]) / 2);
}

export interface CityFlight {
  slug: string;
  /** 「桃園→福岡」（ja：「福岡→桃園」） */
  label: string;
  /** 分鐘：有直飛＝表定中位數；沒有＝粗估 */
  minutes: number;
  /** true＝來自 TDX 表定（有直飛） */
  direct: boolean;
  weekly: number;
}

/** 從台灣飛到這個城市（日文頁：從這個城市飛台灣）的航線頁，直飛的排前面（每週班次多的先），最多 limit 條。
 *  中英文頁是台灣出發的頁面，日文只有日本出發（回程）的頁面 */
export function flightsToCity(id: JpCityId, locale: Locale, limit = 3): CityFlight[] {
  const ja = locale === "ja";
  const en = locale === "en";
  const out: CityFlight[] = [];
  for (const jp of CITY_AIRPORTS[id]) {
    if (!DESTINATIONS.some((d) => d.code === jp)) continue;
    for (const o of ORIGINS) {
      const r = routeInfo(ja ? routeSlug(jp, o.code) : routeSlug(o.code, jp));
      if (!r) continue;
      const sched = scheduledMinutes(r);
      const label = ja ? `${AIRPORT_JA[r.from.code].label}→${AIRPORT_JA[r.to.code].label}` : en ? `${r.from.snEn} → ${r.to.snEn}` : `${r.from.sn}→${r.to.sn}`;
      out.push({ slug: r.slug, label, minutes: sched ?? Math.round(r.hours * 60), direct: sched !== null, weekly: r.flights.reduce((s, f) => s + f.weekly, 0) });
    }
  }
  return out.toSorted((a, b) => Number(b.direct) - Number(a.direct) || b.weekly - a.weekly || a.minutes - b.minutes).slice(0, limit);
}

/** 145 → 「2 小時 25 分」／「2 h 25 min」／「2時間25分」 */
export const minutesText = (m: number, locale: Locale) => hm(m / 60, locale === "en" ? "en" : locale === "ja" ? "ja" : "zh");

/** 現在的月份（日本時間）。只能在 connection() 之後或 "use cache" 裡呼叫（Cache Components 不准在元件本體讀時間） */
export const jstMonth = (now: number) => new Date(now + 9 * 3600_000).getUTCMonth() + 1;

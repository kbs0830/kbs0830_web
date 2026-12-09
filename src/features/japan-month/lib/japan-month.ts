import type { FaqItem } from "@/shared/registry/faq-sources";
import { addDays, holidaysOfYear, longWeekends, WEEKDAY_ZH, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { routeInfo, routeSlug, ORIGINS, DESTINATIONS } from "@/features/airport-distance/lib/popular-routes";
import { SNOW_FESTIVAL, md } from "@/features/sapporo-snow-festival/lib/sapporo-snow-festival";
import { COMFORT, highlightsFor } from "@/features/japan-weather/lib/city-guide";
import { cityMonthData, cityMonthInfo, MONTHS, outfitFor, rainSeasonsFor } from "@/features/japan-weather/lib/fukuoka-climate";
import { dayOfYear, fmtMD, SAKURA_NORMALS, viewingWindow } from "@/features/sakura/lib/sakura";
import { jpCity, type JpCityId } from "@/shared/registry/weather-cities";

// 「日本 X 月去哪裡、穿什麼」月份總覽（2026-12-07，流量研究：Search Console 有「12月 京都 天気」這類「月份＋日本」的搜尋字）：
// /tools/japan-month（索引）、/tools/japan-month/3（12 頁）。全部從現有資料算，沒有手寫數字：
//   氣溫、穿著、雨天、雪日數 → fukuoka-climate.ts（氣象廳平年値／Open-Meteo 近 10 年）
//   本月特色 → city-guide.ts 的 HIGHLIGHTS、sakura.ts 的平年開花滿開、sapporo-snow-festival.ts 的雪祭日期、rainSeasonsFor 的梅雨颱風
//   連假 → jp-holidays.ts（依祝日法算）、年末年始 12/29～1/3 的規則同該檔
//   直飛 → popular-routes.ts（TDX 航空表定）
// 沒有 server-only：頁面、sitemap、單元測試都讀。

/** 連假與雪祭日期用的年份（下一個還沒過的年份；到 2027 年底再改） */
export const MONTH_YEAR = 2027;

/** 由北到南（頁面上溫度橫條的順序，跟緯度一致，不是排名） */
const NORTH_TO_SOUTH: JpCityId[] = ["sapporo", "sendai", "tokyo", "nagoya", "kyoto", "osaka", "hiroshima", "fk", "naha"];

/** 溫度橫條的固定刻度（°C）：12 個月共用同一把尺，換月份時才看得出差別。札幌 1 月平均最低約 -7，那霸 8 月平均最高約 33 */
export const SCALE = { min: -10, max: 36 } as const;

export interface CityDirect {
  /** 這個城市降落的機場代碼（FUK、CTS…） */
  airport: string;
  /** 最近的直飛出發地（高雄優先、其次桃園…）；沒有直飛是 null */
  from: { code: string; zh: string; sn: string } | null;
  weekly: number;
  time: string;
  km: number;
  airlines: string[];
  /** /tools/airport-distance/<slug> */
  slug: string | null;
}

export interface CityMonth {
  id: JpCityId;
  zh: string;
  slug: string;
  low: number;
  high: number;
  rainyDays: number;
  snowDays: number;
  tier: string;
  summary: string;
  /** 這個月的城市頁 /tools/<slug>/<month> */
  href: string;
  /** 高雄同月平均（參考線） */
  kaohsiung: { low: number; high: number };
  direct: CityDirect;
}

export interface MonthFeature {
  kind: "snow-festival" | "sakura" | "rain" | "typhoon" | "year-end" | "city";
  /** 一句話（中文），數字都是算的 */
  text: string;
  /** 連到站內哪一頁（有才有） */
  href?: string;
  linkLabel?: string;
}

export interface MonthHoliday {
  date: string;
  /** 5/3（一） */
  label: string;
  name: string;
}

export interface MonthLong {
  start: string;
  end: string;
  days: number;
  /** 5/1（六）～5/5（三）共 5 天 */
  label: string;
  names: string[];
  yearEnd: boolean;
}

export interface MonthSummary {
  month: number;
  cities: CityMonth[];
  coldest: CityMonth;
  warmest: CityMonth;
  /** 溫度最舒服（COMFORT 範圍內）的城市 */
  comfort: CityMonth[];
  features: MonthFeature[];
  holidays: MonthHoliday[];
  longWeekends: MonthLong[];
  /** 這個月有沒有年末年始的店休（12/29～31、1/1～3） */
  closure: string | null;
  /** 第一屏的一句結論 */
  headline: string;
  title: string;
  description: string;
  faq: FaqItem[];
}

const ORDER = ["KHH", "TPE", "TSA", "RMQ", "TNN"];

function directOf(airport: string): CityDirect {
  const dest = DESTINATIONS.find((d) => d.code === airport)!;
  for (const code of ORDER) {
    const o = ORIGINS.find((x) => x.code === code)!;
    const r = routeInfo(routeSlug(o.code, dest.code));
    if (!r || r.flights.length === 0) continue;
    return {
      airport,
      from: { code: o.code, zh: o.label, sn: o.sn },
      weekly: r.flights.reduce((n, f) => n + f.weekly, 0),
      time: r.time,
      km: r.km,
      airlines: [...new Set(r.flights.map((f) => f.airline).filter((a): a is string => !!a))],
      slug: r.slug,
    };
  }
  const tpe = routeInfo(routeSlug("TPE", dest.code));
  return { airport, from: null, weekly: 0, time: tpe?.time ?? "", km: tpe?.km ?? 0, airlines: [], slug: tpe?.slug ?? null };
}

const r0 = (n: number) => Math.round(n);
/** 「15～20°C」：單位只寫一次 */
const fmtRange = (lo: number, hi: number) => `${r0(lo)}～${r0(hi)}°C`;
const wd = (d: string) => `${md(d)}（${WEEKDAY_ZH[weekdayOf(d)]}）`;
const monthEnd = (month: number) => addDays(`${MONTH_YEAR + (month === 12 ? 1 : 0)}-${String((month % 12) + 1).padStart(2, "0")}-01`, -1);
const monthStart = (month: number) => `${MONTH_YEAR}-${String(month).padStart(2, "0")}-01`;

function cityMonth(id: JpCityId, month: number): CityMonth {
  const c = cityMonthData(id)[month - 1];
  const info = cityMonthInfo(id, month)!;
  const o = outfitFor(c.high, c.low);
  const c0 = jpCity(id);
  return {
    id,
    zh: c0.zh,
    slug: c0.slug,
    low: c.low,
    high: c.high,
    rainyDays: c.rainyDays,
    snowDays: c.snowDays ?? 0,
    tier: o.tier,
    summary: o.summary,
    href: `/tools/${c0.slug}/${month}`,
    kaohsiung: { low: info.kaohsiung.low, high: info.kaohsiung.high },
    direct: directOf(c0.airport),
  };
}

function featuresOf(month: number, cities: CityMonth[]): MonthFeature[] {
  const out: MonthFeature[] = [];
  const sakuraBy = (n: (typeof SAKURA_NORMALS)[number]) => {
    const [, end] = viewingWindow(n);
    return month >= n.bloom[0] && month <= end[0];
  };
  const [a, b] = [SNOW_FESTIVAL.start, SNOW_FESTIVAL.end];
  if (Number(a.slice(5, 7)) === month || Number(b.slice(5, 7)) === month) {
    out.push({ kind: "snow-festival", text: `札幌雪祭 ${md(a)}～${md(b)}（${MONTH_YEAR} 年官網日期），大通公園、つどーむ、すすきの三個會場`, href: "/tools/sapporo-snow-festival", linkLabel: "雪祭 × 春節連假 →" });
  }
  const bloom = SAKURA_NORMALS.filter((n) => NORTH_TO_SOUTH.includes(n.id)).filter(sakuraBy).toSorted((x, y) => dayOfYear(x.full) - dayOfYear(y.full));
  if (bloom.length) {
    out.push({
      kind: "sakura",
      text: `櫻花（平年值）：${bloom.map((n) => `${jpCity(n.id).zh} ${fmtMD(n.bloom, "zh-Hant")} 開花、${fmtMD(n.full, "zh-Hant")} 滿開${n.species === "hikan" ? "（寒緋櫻）" : ""}`).join("；")}`,
      href: "/tools/sakura",
      linkLabel: "櫻花日期總覽 →",
    });
  }
  const plum = NORTH_TO_SOUTH.map(jpCity).filter((c) => rainSeasonsFor(c.id).plum?.months.includes(month) && c.id !== "sapporo");
  if (plum.length) out.push({ kind: "rain", text: `梅雨季：${plum.map((c) => c.zh).join("、")}（常整天陰雨，北海道沒有明顯梅雨）` });
  const typhoon = NORTH_TO_SOUTH.map(jpCity).filter((c) => rainSeasonsFor(c.id).typhoon?.months.includes(month));
  if (typhoon.length) out.push({ kind: "typhoon", text: `颱風季：${typhoon.map((c) => c.zh).join("、")}，班機與船班可能受影響，出發前看預報` });
  if (month === 12) out.push({ kind: "year-end", text: "12/29 起進入年末年始：官廳、銀行休息，很多店家與餐廳休到 1/3", href: "/tools/japan-new-year", linkLabel: "年末年始店家怎麼休 →" });
  if (month === 1) out.push({ kind: "year-end", text: "1/1～1/3 是年始：官廳、銀行休息，很多店家休息或縮短營業，神社初詣人潮很多", href: "/tools/japan-new-year", linkLabel: "年末年始店家怎麼休 →" });
  // 各城市自己的月份特色（city-guide.ts）。櫻花、雪祭上面已經有專門的一列，不重複
  for (const c of cities) {
    for (const h of highlightsFor(c.id, month)) {
      if (/櫻花|札幌雪祭/.test(h.zh)) continue;
      out.push({ kind: "city", text: `${c.zh}：${h.zh}` });
    }
  }
  return out;
}

function holidayData(month: number): { holidays: MonthHoliday[]; longs: MonthLong[] } {
  const from = monthStart(month);
  const to = monthEnd(month);
  const holidays = [...holidaysOfYear(MONTH_YEAR), ...(month === 12 ? holidaysOfYear(MONTH_YEAR + 1) : [])]
    .filter((h) => h.date >= from && h.date <= to)
    .map((h) => ({ date: h.date, label: wd(h.date), name: h.name }));
  const seen = new Set<string>();
  const longs = [...longWeekends(MONTH_YEAR - 1), ...longWeekends(MONTH_YEAR)]
    .filter((l) => l.end >= from && l.start <= to && !seen.has(l.start) && seen.add(l.start))
    .map((l) => ({ start: l.start, end: l.end, days: l.days, label: `${wd(l.start)}～${wd(l.end)}共 ${l.days} 天`, names: l.names, yearEnd: l.yearEnd }));
  return { holidays, longs };
}

function headlineOf(month: number, cities: CityMonth[], coldest: CityMonth, warmest: CityMonth, comfort: CityMonth[], longs: MonthLong[]): string {
  const parts: string[] = [];
  const snowy = cities.toSorted((x, y) => y.snowDays - x.snowDays)[0];
  if (snowy.snowDays >= 20) {
    const fest = month === Number(SNOW_FESTIVAL.start.slice(5, 7)) ? `（雪祭 ${md(SNOW_FESTIVAL.start)}～${md(SNOW_FESTIVAL.end)}）` : month === Number(SNOW_FESTIVAL.start.slice(5, 7)) - 1 ? `（雪祭 ${md(SNOW_FESTIVAL.start)} 起）` : "";
    parts.push(`想看雪去${snowy.zh}${fest}`);
  }
  const highs = cities.map((c) => c.high).toSorted((x, y) => x - y);
  const median = highs[Math.floor(highs.length / 2)];
  if (median < COMFORT.highMin) parts.push(`怕冷去${warmest.zh}（平均 ${fmtRange(warmest.low, warmest.high)}）`);
  else if (median >= COMFORT.highMax - 1 && coldest.high < 30) parts.push(`怕熱去${coldest.zh}（平均 ${fmtRange(coldest.low, coldest.high)}）`);
  else if (comfort.length) parts.push(`最舒服的是${comfort.slice(0, 3).map((c) => c.zh).join("、")}（平均 ${fmtRange(Math.min(...comfort.slice(0, 3).map((c) => c.low)), Math.max(...comfort.slice(0, 3).map((c) => c.high)))}）`);
  const bloom = SAKURA_NORMALS.filter((n) => NORTH_TO_SOUTH.includes(n.id) && n.full[0] === month).toSorted((x, y) => dayOfYear(x.full) - dayOfYear(y.full));
  if (bloom.length) parts.push(`賞櫻看${bloom.slice(0, 3).map((n) => jpCity(n.id).zh).join("、")}（平年約 ${fmtMD(bloom[0].full, "zh-Hant")} 滿開）`);
  const rainy = cities.filter((c) => rainSeasonsFor(c.id).plum?.months.includes(month) && c.id !== "sapporo");
  if (rainy.length >= 4) parts.push("梅雨季，行程留雨天備案");
  else if (NORTH_TO_SOUTH.map(jpCity).filter((c) => rainSeasonsFor(c.id).typhoon?.months.includes(month)).length >= 4) parts.push("颱風季，班機可能受影響");
  if (month === 1) parts.push("1/1～1/3 很多店休");
  if (month === 12) parts.push("12/29 起很多店休");
  if (parts.length < 4) {
    const big = longs.find((l) => l.days >= 4 && !l.yearEnd);
    if (big) parts.push(`${md(big.start)}～${md(big.end)} 連假人多價貴`);
  }
  return `${month} 月去日本：${parts.join("；")}。`;
}

export function parseMonth(s: string): number | null {
  if (!/^(?:[1-9]|1[0-2])$/.test(s)) return null;
  return Number(s);
}

export { MONTHS };

export function monthSummary(month: number): MonthSummary | null {
  if (!MONTHS.includes(month)) return null;
  const cities = NORTH_TO_SOUTH.map((id) => cityMonth(id, month));
  const coldest = cities.toSorted((x, y) => x.high - y.high)[0];
  const warmest = cities.toSorted((x, y) => y.high - x.high)[0];
  const comfort = cities
    .filter((c) => c.high >= COMFORT.highMin && c.high <= COMFORT.highMax && c.low >= COMFORT.lowMin && c.rainyDays <= COMFORT.rainyMax)
    .toSorted((x, y) => Math.abs(x.high - 22) - Math.abs(y.high - 22));
  const { holidays, longs } = holidayData(month);
  const closure = month === 12 ? "12/29～12/31" : month === 1 ? "1/1～1/3" : null;
  const headline = headlineOf(month, cities, coldest, warmest, comfort, longs);
  const features = featuresOf(month, cities);
  const title = `${month} 月 日本 去哪裡、穿什麼｜${coldest.zh} ${fmtRange(coldest.low, coldest.high)}、${warmest.zh} ${fmtRange(warmest.low, warmest.high)}`;
  const description = `${headline}9 個城市 ${month} 月的平均高低溫與穿著、這個月的活動、日本連假、從台灣直飛要多久（氣象廳平年值，不是預報）。`;

  const tiers = new Map<string, string[]>();
  for (const c of cities) tiers.set(c.tier, [...(tiers.get(c.tier) ?? []), c.zh]);
  const wearA = [...tiers].map(([t, names]) => `${names.join("、")}穿「${t}」`).join("；");
  const faq: FaqItem[] = [
    {
      q: `${month} 月去日本穿什麼？`,
      a: `${month} 月 9 個城市的平均高低溫從${coldest.zh} ${fmtRange(coldest.low, coldest.high)} 到${warmest.zh} ${fmtRange(warmest.low, warmest.high)}。照平均最高溫、最低溫分：${wearA}。這是氣象廳平年值（福岡、大阪、東京是近 10 年平均），不是預報，出發前一週再看預報。`,
    },
    {
      q: `${month} 月去日本哪裡最好？`,
      a: `${headline}${comfort.length ? `氣溫落在舒服範圍（高溫 ${COMFORT.highMin}～${COMFORT.highMax}°C、低溫 ${COMFORT.lowMin}°C 以上、下雨不超過 ${COMFORT.rainyMax} 天）的城市：${comfort.map((c) => c.zh).join("、")}。` : `這個月 9 個城市沒有一個同時符合「高溫 ${COMFORT.highMin}～${COMFORT.highMax}°C、低溫 ${COMFORT.lowMin}°C 以上、下雨不超過 ${COMFORT.rainyMax} 天」，要依想看的東西挑。`}`,
    },
  ];
  return { month, cities, coldest, warmest, comfort, features, holidays, longWeekends: longs, closure, headline, title, description, faq };
}

export const monthPath = (m: number) => `/tools/japan-month/${m}`;

import { JP_WEATHER_CITIES, WEATHER_CITY_IDS, jpCity, type JpCityId } from "@/shared/registry/weather-cities";
import { addDays, holidaysOfYear, longWeekends, supportedYear, weekdayOf, WEEKDAY_ZH, type Holiday, type LongWeekend } from "@/features/jp-holidays/lib/jp-holidays";
import { OBON, TW_LONG, type TwLong } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { SAKURA_NORMALS, dayOfYear, fmtMD, viewingWindow } from "@/features/sakura/lib/sakura";
import { outfitFor } from "@/features/japan-weather/lib/outfit";
import { intensityLabel, intensityRank, PREF_ZH, type Intensity } from "@/features/japan-earthquake/lib/parse";
import { DESTINATIONS } from "@/features/plug-check/lib/plug-check";
import { LIMITS as PB } from "@/features/power-bank/lib/rules";
import { LIMITS as TC } from "@/features/taiwan-customs/lib/rules";
import { REFUND_START, TAX_FREE_MIN_EXCL } from "@/features/japan-tax/lib/japan-tax";

// 我的旅程（/tools/my-trip，2026-12-09，使用者選「我的旅程整合頁」）：填出發日、回程日、城市，一頁串起現有工具的資料。
// 這支是純函式（瀏覽器、單元測試都用）：每一塊只產生「一句白話結論＋幾行補充＋連回原工具」，不把原工具搬過來。
// 資料全部 import 現有模組，不複製：假日（jp-holidays、tw-jp-holidays）、櫻花平年值（sakura）、穿著（outfit）、震度（japan-earthquake/parse）、
// 插頭（plug-check）、行動電源（power-bank/rules）、回台免稅（taiwan-customs/rules）、退稅（japan-tax）。
// 月平均、紅葉這類大資料、即時資料（預報、匯率、地震）由伺服器算好傳進來（MonthNormal、TripLive），client 不載入 13 城 JSON。
// 網址參數只放日期與城市（from、to、c），沒有任何個資。

export const MAX_DAYS = 30;
export const MAX_CITIES = 4;
export const STORAGE_KEY = "my-trip";

export interface Trip {
  /** YYYY-MM-DD，出發日（日本當地日期） */
  from: string;
  /** YYYY-MM-DD，回程日 */
  to: string;
  cities: JpCityId[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 合法的日曆日期，而且在假日計算支援的年份內（2022–2099） */
export function isDate(s: string | null | undefined): s is string {
  if (!s || !DATE_RE.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s && supportedYear(Number(s.slice(0, 4)));
}

const isCity = (s: string): s is JpCityId => (WEATHER_CITY_IDS as readonly string[]).includes(s);

/** 天數（含頭尾）；to 早於 from 回 0 */
export const tripLength = (from: string, to: string) => (to < from ? 0 : Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1);

/** 把輸入收成合法的行程：日期對調、超過 MAX_DAYS 截掉、城市去重與限制個數。日期不合法回 null */
export function normalizeTrip(from: string | null | undefined, to: string | null | undefined, cities: readonly string[]): Trip | null {
  if (!isDate(from)) return null;
  let a = from;
  let b = isDate(to) ? to : from;
  if (b < a) [a, b] = [b, a];
  if (tripLength(a, b) > MAX_DAYS) b = addDays(a, MAX_DAYS - 1);
  const c = [...new Set(cities.filter(isCity))].slice(0, MAX_CITIES);
  return { from: a, to: b, cities: c };
}

/** 網址參數 → 行程（from、to、c=fk,tokyo）；沒有 from 回 null */
export function parseTrip(get: (key: string) => string | null): Trip | null {
  return normalizeTrip(get("from"), get("to"), (get("c") ?? "").split(","));
}

export function tripQuery(t: Trip): string {
  const q = new URLSearchParams({ from: t.from, to: t.to });
  if (t.cities.length) q.set("c", t.cities.join(","));
  return q.toString();
}

/** localStorage 存的字串 → 行程；壞掉的資料當作沒有 */
export function decodeStored(raw: string): Trip | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { from?: unknown; to?: unknown; c?: unknown };
    return normalizeTrip(typeof v.from === "string" ? v.from : null, typeof v.to === "string" ? v.to : null, Array.isArray(v.c) ? v.c.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return null;
  }
}
export const encodeStored = (t: Trip) => JSON.stringify({ from: t.from, to: t.to, c: t.cities });

/** 還沒填過時的範例：今天起 3 週後出發、5 天、福岡（台灣直飛最多的城市之一） */
export function exampleTrip(today: string): Trip {
  const from = addDays(today, 21);
  return { from, to: addDays(from, 4), cities: ["fk"] };
}

export function tripDates(t: Trip): string[] {
  const out: string[] = [];
  for (let d = t.from; d <= t.to; d = addDays(d, 1)) out.push(d);
  return out;
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
/** 「3/28（六）」 */
export const mdw = (d: string) => `${md(d)}（${WEEKDAY_ZH[weekdayOf(d)]}）`;
const range = (a: string, b: string) => (a === b ? mdw(a) : `${mdw(a)}～${mdw(b)}`);
const cityName = (id: JpCityId) => jpCity(id).zh;
const join = (xs: string[]) => xs.join("、");

/** 一塊的結果：headline＝白話結論；lines＝補充（每城一行之類）；tone＝warn 只給「出事了」 */
export interface Block {
  headline: string;
  lines: { key: string; text: string; href?: string }[];
  tone?: "warn";
}

// ── 摘要 ──
export function summaryLine(t: Trip, today: string): string {
  const n = tripLength(t.from, t.to);
  const nights = n > 1 ? `${n} 天 ${n - 1} 夜` : "當天來回";
  const where = t.cities.length ? join(t.cities.map(cityName)) : "還沒選城市";
  const when = today > t.to ? "這趟已經結束" : today === t.from ? "今天出發" : today > t.from ? "旅途中" : `還有 ${tripLength(today, t.from) - 1} 天出發`;
  return `${range(t.from, t.to)}，${nights}，${where}；${when}。`;
}

// ── 天氣 ──
/** 每月平均（伺服器從 climate-data／jma-normals 算好傳進來，第 0 個是 1 月） */
export interface MonthNormal {
  high: number;
  low: number;
  rainy: number;
}
export type Normals = Record<JpCityId, MonthNormal[]>;
export interface DayForecast {
  date: string;
  max: number;
  min: number;
  label: string;
}
export type Forecasts = Partial<Record<JpCityId, DayForecast[]>>;

const slugOf = (id: JpCityId) => JP_WEATHER_CITIES.find((c) => c.id === id)!.slug;

interface CityWeather {
  id: JpCityId;
  low: number;
  /** 不含城市名的那句 */
  body: string;
  href: string;
  tier: string;
}

function cityWeather(id: JpCityId, t: Trip, normals: Normals, forecast: DayForecast[] | undefined): CityWeather {
  const days = (forecast ?? []).filter((d) => d.date >= t.from && d.date <= t.to);
  if (days.length) {
    const max = Math.max(...days.map((d) => d.max));
    const min = Math.min(...days.map((d) => d.min));
    const labels = [...new Set(days.map((d) => d.label))].join("、");
    const o = outfitFor(Math.round(days.reduce((s, d) => s + d.max, 0) / days.length), min);
    const partial = days.at(-1)!.date < t.to ? `（預報只到 ${md(days.at(-1)!.date)}）` : "";
    return { id, low: min, tier: o.tier, href: `/tools/${slugOf(id)}`, body: `預報 ${range(days[0].date, days.at(-1)!.date)} 最高 ${max}°、最低 ${min}°，${labels}${partial}。${o.summary}` };
  }
  const months = [...new Set(tripDates(t).map((d) => Number(d.slice(5, 7))))];
  const ms = months.map((m) => normals[id][m - 1]);
  const hi = ms.map((m) => m.high);
  const lo = ms.map((m) => m.low);
  const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}°` : `${Math.min(...xs)}～${Math.max(...xs)}°`);
  const label = months.length === 1 ? `${months[0]} 月` : `${months[0]}～${months.at(-1)} 月`;
  const rainy = months.length === 1 ? `，一個月約 ${ms[0].rainy} 天下雨` : "";
  // 跨兩個月時，穿著照比較冷的那個月準備
  const o = outfitFor(Math.min(...hi), Math.min(...lo));
  return { id, low: Math.min(...lo), tier: o.tier, href: `/tools/${slugOf(id)}/${months[0]}`, body: `${label}平均最高 ${span(hi)}、最低 ${span(lo)}${rainy}。${o.summary}` };
}

/** 天氣：出發在 4 天內用預報，其他用每月平均（平年）。多個城市時結論寫最冷的那個 */
export function weatherBlock(t: Trip, normals: Normals, forecasts: Forecasts | null): Block {
  if (!t.cities.length) return { headline: "選了城市才看得到那幾天的天氣。", lines: [] };
  const list = t.cities.map((id) => cityWeather(id, t, normals, forecasts?.[id]));
  const usesForecast = t.cities.some((id) => (forecasts?.[id] ?? []).some((d) => d.date >= t.from && d.date <= t.to));
  const coldest = list.reduce((a, b) => (b.low < a.low ? b : a));
  const basis = usesForecast ? "看預報" : "看往年平均";
  const headline = list.length === 1 ? `${cityName(list[0].id)} ${list[0].body}` : `${basis}，最冷的是${cityName(coldest.id)}（最低 ${coldest.low}°），行李照「${coldest.tier}」準備。`;
  // 只有一個城市時結論已經是那一句，下面只留連結（不重複同一句）
  if (list.length === 1) {
    const c = list[0];
    const month = c.href.split("/")[3];
    return { headline, lines: [{ key: c.id, text: month ? `${cityName(c.id)} ${month} 月的天氣與穿搭` : `${cityName(c.id)}現在幾度、這幾天穿什麼`, href: c.href }] };
  }
  return { headline, lines: list.map((c) => ({ key: c.id, text: `${cityName(c.id)}：${c.body}`, href: c.href })) };
}

// ── 假日與人潮 ──
const overlapsTrip = (t: Trip, a: string, b: string) => a <= t.to && b >= t.from;

export function holidayInfo(t: Trip) {
  const y0 = Number(t.from.slice(0, 4));
  const y1 = Number(t.to.slice(0, 4));
  const years: number[] = [];
  for (let y = y0; y <= y1; y++) years.push(y);
  const jpDays: Holiday[] = years.flatMap((y) => holidaysOfYear(y)).filter((h) => h.date >= t.from && h.date <= t.to);
  // 跨年的連假算在起點那年：往前多看一年
  const jpLong: LongWeekend[] = [y0 - 1, ...years].filter(supportedYear).flatMap((y) => longWeekends(y)).filter((l) => overlapsTrip(t, l.start, l.end));
  const obon = years.some((y) => overlapsTrip(t, OBON(y).start, OBON(y).end));
  const yearEnd = tripDates(t).some((d) => d.slice(5) >= "12-29" || d.slice(5) <= "01-03");
  const tw: TwLong[] = years.flatMap((y) => [...(TW_LONG[y - 1] ?? []), ...(TW_LONG[y] ?? [])]).filter((x, i, a) => a.indexOf(x) === i && overlapsTrip(t, x.start, x.end));
  const twUnknown = years.filter((y) => !(y in TW_LONG));
  return { jpDays, jpLong, obon, yearEnd, tw, twUnknown };
}

export function holidayBlock(t: Trip): Block {
  const h = holidayInfo(t);
  const names = (l: LongWeekend) => join([...new Set(l.names)].slice(0, 3));
  const headline = h.jpLong.length
    ? `碰到日本連假（${h.jpLong.map((l) => `${range(l.start, l.end)} ${l.days} 天`).join("；")}），熱門景點、新幹線、飯店會比較擠，早點訂。`
    : h.obon
      ? "碰到日本お盆（約 8/13～16，很多公司放假返鄉），新幹線和高速公路最擠。"
      : h.jpDays.length
        ? `有 ${h.jpDays.length} 天是日本國定假日，當天景點人多一點，其他是平日。`
        : "行程裡沒有日本國定假日，避開了日本人出遊的連假。";
  const lines: Block["lines"] = [];
  for (const l of h.jpLong) lines.push({ key: `jl-${l.start}`, text: `日本連假 ${range(l.start, l.end)}：${names(l)}`, href: "/tools/jp-holidays" });
  if (!h.jpLong.length) for (const d of h.jpDays) lines.push({ key: `jd-${d.date}`, text: `日本假日 ${mdw(d.date)}：${d.name}`, href: "/tools/jp-holidays" });
  if (h.obon && h.jpLong.length) lines.push({ key: "obon", text: "也碰到お盆（約 8/13～16，不是國定假日，但很多公司放假）", href: "/tools/jp-holidays" });
  if (h.yearEnd) lines.push({ key: "ye", text: "12/29～1/3 是日本年末年始：官廳、銀行休息，部分店家與景點公休", href: "/tools/japan-new-year" });
  for (const x of h.tw) lines.push({ key: `tw-${x.start}`, text: `也碰到台灣${x.name[0]}連假（${range(x.start, x.end)}），機票較貴、機場人多`, href: "/tools/jp-holidays" });
  if (!h.tw.length && h.twUnknown.length) lines.push({ key: "tw-unknown", text: `台灣 ${h.twUnknown.join("、")} 年的連假還沒收錄（人事行政總處公布後補上）` });
  else if (!h.tw.length) lines.push({ key: "tw-none", text: "沒碰到台灣連假" });
  return { headline, lines };
}

// ── 櫻花・紅葉 ──
/** 紅葉：伺服器從 city-guide 的每月特色挑出提到紅葉／楓的那句（city → 月 → 句子） */
export type KoyoNotes = Partial<Record<JpCityId, Partial<Record<number, string>>>>;

/** 行程日期 → 平年日序（不看年份；跨年的行程每天各算一次） */
const doys = (t: Trip) => tripDates(t).map((d) => dayOfYear([Number(d.slice(5, 7)), Number(d.slice(8, 10))]));

export function seasonBlock(t: Trip, koyo: KoyoNotes): Block {
  const days = doys(t);
  const lines: Block["lines"] = [];
  const inBloom: JpCityId[] = [];
  for (const id of t.cities) {
    const n = SAKURA_NORMALS.find((s) => s.id === id);
    if (!n) continue;
    const bloom = dayOfYear(n.bloom);
    const full = dayOfYear(n.full);
    const [w0, w1] = viewingWindow(n);
    const name = cityName(id);
    const base = `${name}：開花平年 ${fmtMD(n.bloom, "zh-Hant")}、滿開 ${fmtMD(n.full, "zh-Hant")}`;
    // 開花到滿開後一週算「花期內」（滿開後約一週落花）
    if (days.some((d) => d >= bloom && d <= full + 7)) {
      inBloom.push(id);
      lines.push({ key: `sk-${id}`, text: `${base}，行程在花期內（最好看約 ${fmtMD(w0, "zh-Hant")}～${fmtMD(w1, "zh-Hant")}）`, href: "/tools/sakura" });
    } else if (days.at(-1)! < bloom && bloom - days.at(-1)! <= 21) {
      lines.push({ key: `sk-${id}`, text: `${base}，行程比平年開花早 ${bloom - days.at(-1)!} 天，可能還沒開（每年會差一週以上）`, href: "/tools/sakura" });
    } else if (days[0] > full + 7 && days[0] - full <= 21) {
      lines.push({ key: `sk-${id}`, text: `${base}，行程時大多已經落花`, href: "/tools/sakura" });
    }
  }
  const months = [...new Set(tripDates(t).map((d) => Number(d.slice(5, 7))))];
  const koyoLines: Block["lines"] = [];
  for (const id of t.cities)
    for (const m of months) {
      const s = koyo[id]?.[m];
      if (s) koyoLines.push({ key: `ky-${id}-${m}`, text: `${cityName(id)} ${m} 月：${s}`, href: `/tools/${slugOf(id)}/${m}` });
    }
  const headline = inBloom.length
    ? `${join(inBloom.map(cityName))}的行程碰到櫻花季（照氣象廳平年值，每年會前後差一週）。`
    : koyoLines.length
      ? `${join([...new Set(koyoLines.map((l) => l.text.split(" ")[0]))])}這段時間通常有紅葉可看。`
      : lines.length
        ? "櫻花季的邊緣，可能還沒開或已經落花。"
        : "這段時間不是櫻花季（日本櫻花大約 1 月沖繩到 5 月札幌），也沒有紅葉的季節提示。";
  return { headline, lines: [...lines, ...koyoLines] };
}

// ── 匯率 ──
export interface JpyLive {
  bank: string;
  /** 現鈔賣出（1 日圓換多少台幣） */
  rate: number;
  /** 最新市場價比近 90 天幾 % 的日子便宜；資料不夠 null */
  pct: number | null;
  at: number;
  stale: boolean;
}

const nf = new Intl.NumberFormat("en-US");

export function jpyBlock(j: JpyLive | null): Block {
  if (!j) return { headline: "銀行牌價暫時讀不到，晚點再看日幣換匯頁。", lines: [] };
  const tenK = Math.round(10000 * j.rate);
  const lines: Block["lines"] = [];
  if (j.pct !== null) lines.push({ key: "pct", text: `市場價比近 90 天 ${j.pct}% 的日子便宜（數字越大越划算）` });
  lines.push({ key: "more", text: "5 家銀行比價、走勢圖、換一筆差多少", href: "/tools/jpy" });
  return { headline: `今天換日幣現鈔最便宜的是${j.bank}（${j.rate}），1 萬日圓約 NT$ ${nf.format(tenK)}。`, lines };
}

// ── 地震 ──
export interface QuakeLite {
  at: string;
  maxInt: Intensity;
  place: string | null;
  /** 有震度的都道府縣代碼（"40"＝福岡） */
  prefs: string[];
}
export interface QuakeLive {
  /** 最近 7 天，新的在前 */
  quakes: QuakeLite[];
  notices: { title: string; at: string }[];
  /** null＝從來沒拿到過氣象廳資料 */
  at: number | null;
}

/** 城市 → 都道府縣代碼（氣象廳的 code） */
export const CITY_PREF: Record<JpCityId, string> = {
  fk: "40",
  osaka: "27",
  tokyo: "13",
  sapporo: "01",
  naha: "47",
  kyoto: "26",
  nagoya: "23",
  hiroshima: "34",
  sendai: "04",
  kumamoto: "43",
  kagoshima: "46",
  hakodate: "01",
  kanazawa: "17",
  okayama: "33",
  yonago: "31",
  miyazaki: "45",
  saga: "41",
  takamatsu: "37",
  matsuyama: "38",
  niigata: "15",
};

const jstMd = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const strongest = (qs: QuakeLite[]) => qs.reduce<QuakeLite | null>((a, q) => (!a || intensityRank(q.maxInt) > intensityRank(a.maxInt) ? q : a), null);

export function quakeBlock(t: Trip, q: QuakeLive | null): Block {
  if (!q || q.at === null) return { headline: "氣象廳的地震資料暫時讀不到，晚點再看地震頁。", lines: [{ key: "more", text: "日本地震即時・旅客版", href: "/tools/japan-earthquake" }] };
  const prefs = [...new Set(t.cities.map((id) => CITY_PREF[id]))];
  const where = prefs.length ? join(prefs.map((p) => PREF_ZH[p])) : "日本";
  const mine = prefs.length ? q.quakes.filter((x) => x.prefs.some((p) => prefs.includes(p))) : q.quakes;
  const top = strongest(mine);
  const all = strongest(q.quakes);
  const headline = top ? `最近 7 天${where}有感地震 ${mine.length} 次，最大震度 ${intensityLabel(top.maxInt)}（${jstMd(top.at)}）。` : `最近 7 天${where}沒有有感地震。`;
  const lines: Block["lines"] = [];
  if (all && prefs.length) lines.push({ key: "all", text: `全日本最大震度 ${intensityLabel(all.maxInt)}（${jstMd(all.at)}${all.place ? ` ${all.place}` : ""}），7 天共 ${q.quakes.length} 次` });
  lines.push({ key: "more", text: "各震度是什麼感覺、電車會不會停、遇到地震怎麼做", href: "/tools/japan-earthquake" });
  const notice = q.notices[0];
  if (notice) return { headline: `氣象廳發布了「${notice.title}」，出發前先看清楚。${headline}`, lines, tone: "warn" };
  return { headline, lines };
}

// ── 出發前準備 ──
/** 東日本 50Hz、西日本 60Hz（plug-check 的分法：東京、仙台、北海道是東日本） */
const EAST: readonly JpCityId[] = ["tokyo", "sendai", "sapporo", "hakodate"];

export function prepBlock(t: Trip): Block {
  const groups = (["jp-east", "jp-west"] as const)
    .map((id) => ({ d: DESTINATIONS.find((x) => x.id === id)!, cities: t.cities.filter((c) => EAST.includes(c) === (id === "jp-east")) }))
    .filter((g) => g.cities.length);
  const hzText = groups.length ? `；${join(groups.map((g) => `${join(g.cities.map(cityName))} ${g.d.hz[0]}Hz`))}` : "";
  const v = DESTINATIONS.find((x) => x.id === "jp-west")!.volts;
  const lines: Block["lines"] = [
    { key: "entry", text: "出發前在 Visit Japan Web 先登錄入境審查與海關申報資料", href: "/tools/japan-entry" },
    { key: "pb", text: `行動電源每人最多 ${PB.perPerson} 顆、只能手提不能託運，${PB.freeWh} Wh 以下直接帶，機上不能充電`, href: "/tools/power-bank" },
    { key: "plug", text: `日本 ${v}V、A 型插座（兩片扁的插頭直接插）${hzText}；吹風機這類電熱電器功率會變小`, href: "/tools/plug-check" },
  ];
  if (t.to >= REFUND_START) lines.push({ key: "tax", text: `退稅是先付含稅：同店同日稅抜 ¥${nf.format(TAX_FREE_MIN_EXCL)} 以上，出境時海關確認後才退`, href: "/tools/japan-tax#refund" });
  lines.push({ key: "tc", text: `回台灣免稅：酒 ${TC.alcoholFreeL} 公升、香菸 ${TC.cigFree} 支、其他東西 NT$ ${nf.format(TC.goodsFreeTwd)}；肉乾、水果不能帶`, href: "/tools/taiwan-customs" });
  return { headline: `${lines.length} 件出發前要確認的事，每件點進去有官方出處。`, lines };
}

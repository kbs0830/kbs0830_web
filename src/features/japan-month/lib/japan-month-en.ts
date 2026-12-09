import type { FaqItem } from "@/shared/registry/faq-sources";
import { holidayNameEn, WEEKDAY_EN, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { SNOW_FESTIVAL } from "@/features/sapporo-snow-festival/lib/sapporo-snow-festival";
import { COMFORT, highlightsFor } from "@/features/japan-weather/lib/city-guide";
import { highlightsEn, MONTH_EN, MONTH_SHORT_EN, OUTFIT_EN } from "@/features/japan-weather/lib/city-guide-en";
import { toF } from "@/features/japan-month/lib/climate-en";
import { rainSeasonsFor } from "@/features/japan-weather/lib/fukuoka-climate";
import { MONTH_YEAR, monthSummary, MONTHS, type CityMonth, type MonthSummary } from "@/features/japan-month/lib/japan-month";
import { dayOfYear, fmtMD, SAKURA_NORMALS, viewingWindow } from "@/features/sakura/lib/sakura";
import { jpCity } from "@/shared/registry/weather-cities";

// "Japan in <month>" English pages (2026-12-09, Search Console: 323 English queries such as "weather in japan in january",
// "tokyo weather june", "what to wear in japan in march" averaged position 45, landing on single-city month pages).
// /en/tools/japan-month and /en/tools/japan-month/1..12. Every number comes from the Chinese monthSummary() (japan-month.ts),
// which this module only reads: the Chinese pages' output does not change. Only the English sentences are written here.
// Written for overseas visitors, not for travelers from Taiwan: no Kaohsiung comparison and no flights-from-Taiwan section.
// English pages must not contain Han characters (e2e/i18n.spec.ts; japan-month-en.test.ts checks every string here).

export const monthPathEn = (m: number) => `/en/tools/japan-month/${m}`;

const r0 = (n: number) => Math.round(n);
/** −4 rather than -4: the typographic minus reads better next to an en dash */
const deg = (n: number) => String(r0(n)).replace("-", "−");
/** "15–20" / "−4 to 1" (a dash between two numbers is confusing once one of them is negative) */
const span = (lo: number, hi: number) => (r0(lo) < 0 ? `${deg(lo)} to ${deg(hi)}` : `${deg(lo)}–${deg(hi)}`);
export const rangeC = (lo: number, hi: number) => `${span(lo, hi)}°C`;
export const rangeF = (lo: number, hi: number) => `${span(toF(lo), toF(hi))}°F`;
const rangeCF = (lo: number, hi: number) => `${rangeC(lo, hi)} (${rangeF(lo, hi)})`;
/** "2027-05-03" → "May 3" */
const mdEn = (d: string) => `${MONTH_SHORT_EN[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
/** "2027-05-03" → "Mon, May 3" */
const wdEn = (d: string) => `${WEEKDAY_EN[weekdayOf(d)]}, ${mdEn(d)}`;
/** ["Tokyo", "Kyoto", "Osaka"] → "Tokyo, Kyoto and Osaka" */
export const andList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const nameOf = (id: CityMonth["id"]) => jpCity(id).en;

export interface CityMonthEn {
  id: CityMonth["id"];
  name: string;
  /** /en/tools/<slug>/<month> */
  href: string;
  low: number;
  high: number;
  rainyDays: number;
  snowDays: number;
  /** OUTFIT_EN tier ("Coat or heavy jacket") */
  tier: string;
  summary: string;
}

export interface WearGroupEn {
  tier: string;
  summary: string;
  items: string[];
  cities: string[];
}

export interface MonthFeatureEn {
  kind: "snow-festival" | "sakura" | "rain" | "typhoon" | "year-end" | "city";
  text: string;
  href?: string;
  linkLabel?: string;
}

export interface MonthLongEn {
  start: string;
  /** "Sat, May 1 – Wed, May 5 · 5 days" */
  label: string;
  /** "Golden Week" / "New Year break" when it is one of the well-known ones */
  nickname: string | null;
  names: string[];
}

export interface MonthSummaryEn {
  month: number;
  /** "January" */
  name: string;
  cities: CityMonthEn[];
  coldest: CityMonthEn;
  warmest: CityMonthEn;
  wear: WearGroupEn[];
  features: MonthFeatureEn[];
  holidays: { date: string; label: string; name: string }[];
  longWeekends: MonthLongEn[];
  /** A crowd note that is not a public holiday (Obon in August) */
  crowdNote: string | null;
  /** First-screen answer, a few short sentences */
  headline: string;
  title: string;
  h1: string;
  description: string;
  faq: FaqItem[];
}

const OUTFIT_ORDER = Object.keys(OUTFIT_EN);

function cityEn(c: CityMonth, month: number): CityMonthEn {
  const o = OUTFIT_EN[c.tier];
  if (!o) throw new Error(`No English text for outfit tier "${c.tier}"`);
  return {
    id: c.id,
    name: nameOf(c.id),
    href: `/en/tools/${c.slug}/${month}`,
    low: c.low,
    high: c.high,
    rainyDays: c.rainyDays,
    snowDays: c.snowDays,
    tier: o.tier,
    summary: o.summary,
  };
}

/** Cities grouped by what to wear, coldest tier first (same tiers as the city month pages) */
function wearOf(s: MonthSummary): WearGroupEn[] {
  return OUTFIT_ORDER.flatMap((key) => {
    const cs = s.cities.filter((c) => c.tier === key);
    if (!cs.length) return [];
    const o = OUTFIT_EN[key];
    return [{ tier: o.tier, summary: o.summary, items: o.items, cities: cs.map((c) => nameOf(c.id)) }];
  });
}

const NORTH_TO_SOUTH = (s: MonthSummary) => s.cities.map((c) => c.id);

/** Same rules as featuresOf() in japan-month.ts, with English text */
function featuresEn(s: MonthSummary): MonthFeatureEn[] {
  const month = s.month;
  const ids = NORTH_TO_SOUTH(s);
  const out: MonthFeatureEn[] = [];
  const [a, b] = [SNOW_FESTIVAL.start, SNOW_FESTIVAL.end];
  if (Number(a.slice(5, 7)) === month || Number(b.slice(5, 7)) === month) {
    out.push({
      kind: "snow-festival",
      text: `Sapporo Snow Festival: ${mdEn(a)}–${Number(b.slice(8, 10))}, ${MONTH_YEAR} (official dates), at Odori Park, Tsudome and Susukino`,
      href: "/en/tools/sapporo-snow-festival",
      linkLabel: "Snow Festival guide →",
    });
  }
  const bloom = SAKURA_NORMALS.filter((n) => ids.includes(n.id))
    .filter((n) => month >= n.bloom[0] && month <= viewingWindow(n)[1][0])
    .toSorted((x, y) => dayOfYear(x.full) - dayOfYear(y.full));
  if (bloom.length) {
    out.push({
      kind: "sakura",
      text: `Cherry blossoms (average dates): ${bloom.map((n) => `${nameOf(n.id)} opens ${fmtMD(n.bloom, "en")}, full bloom ${fmtMD(n.full, "en")}${n.species === "hikan" ? " (Taiwan cherry)" : ""}`).join("; ")}`,
      href: "/en/tools/sakura",
      linkLabel: "Cherry blossom dates →",
    });
  }
  const plum = ids.filter((id) => id !== "sapporo" && rainSeasonsFor(id).plum?.months.includes(month));
  if (plum.length) out.push({ kind: "rain", text: `Rainy season (tsuyu) in ${andList(plum.map(nameOf))}: expect gray, wet days. Hokkaido has no real rainy season` });
  const typhoon = ids.filter((id) => rainSeasonsFor(id).typhoon?.months.includes(month));
  if (typhoon.length) out.push({ kind: "typhoon", text: `Typhoon season in ${andList(typhoon.map(nameOf))}: flights and ferries can be cancelled, so check the forecast before you go` });
  if (month === 12)
    out.push({ kind: "year-end", text: "The New Year break starts on Dec 29: government offices and banks close, and many restaurants and smaller shops close until Jan 3 (convenience stores stay open)", href: "/en/tools/japan-new-year", linkLabel: "What's open over New Year →" });
  if (month === 1)
    out.push({ kind: "year-end", text: "Jan 1–3 is the New Year break: government offices and banks close, many restaurants and smaller shops close or open short hours (convenience stores stay open), and shrines are packed with New Year's visitors", href: "/en/tools/japan-new-year", linkLabel: "What's open over New Year →" });
  // Each city's own highlights (city-guide-en.ts, same order as the Chinese list). Cherry blossoms and the Snow Festival already have a line above
  for (const id of ids) {
    const zh = highlightsFor(id, month);
    highlightsEn(id, month).forEach((t, i) => {
      if (/櫻花|札幌雪祭/.test(zh[i]?.zh ?? "")) return;
      out.push({ kind: "city", text: `${nameOf(id)}: ${t}` });
    });
  }
  return out;
}

function longsEn(s: MonthSummary): MonthLongEn[] {
  return s.longWeekends.map((l) => {
    // the New Year break already says so in its nickname
    const names = [...new Set(l.names.filter((n) => !n.startsWith("年末年始")).map(holidayNameEn))];
    const nickname = l.yearEnd ? "New Year break" : l.names.includes("憲法記念日") ? "Golden Week" : l.names.includes("敬老の日") && l.names.includes("秋分の日") ? "Silver Week" : null;
    return { start: l.start, label: `${wdEn(l.start)} – ${wdEn(l.end)} · ${l.days} days`, nickname, names };
  });
}

/** Same rules as headlineOf() in japan-month.ts; one short sentence per point */
function headlineEn(s: MonthSummary, cities: CityMonthEn[]): string {
  const month = s.month;
  const parts: string[] = [];
  const snowy = cities.toSorted((x, y) => y.snowDays - x.snowDays)[0];
  const festMonth = Number(SNOW_FESTIVAL.start.slice(5, 7));
  if (snowy.snowDays >= 20) {
    const fest = month === festMonth ? ` (Snow Festival ${mdEn(SNOW_FESTIVAL.start)}–${Number(SNOW_FESTIVAL.end.slice(8, 10))})` : month === festMonth - 1 ? ` (Snow Festival from ${mdEn(SNOW_FESTIVAL.start)})` : "";
    parts.push(`For snow, head to ${snowy.name}${fest}.`);
  }
  const coldest = cityEn(s.coldest, month);
  const warmest = cityEn(s.warmest, month);
  const highs = s.cities.map((c) => c.high).toSorted((x, y) => x - y);
  const median = highs[Math.floor(highs.length / 2)];
  if (median < COMFORT.highMin) parts.push(`To escape the cold, go south to ${warmest.name}, averaging ${rangeCF(warmest.low, warmest.high)}.`);
  else if (median >= COMFORT.highMax - 1 && s.coldest.high < 30) parts.push(`To escape the heat, go north to ${coldest.name}, averaging ${rangeCF(coldest.low, coldest.high)}.`);
  else if (s.comfort.length) {
    const top = s.comfort.slice(0, 3);
    parts.push(`Most comfortable: ${andList(top.map((c) => nameOf(c.id)))}, averaging ${rangeCF(Math.min(...top.map((c) => c.low)), Math.max(...top.map((c) => c.high)))}.`);
  }
  const ids = NORTH_TO_SOUTH(s);
  const bloom = SAKURA_NORMALS.filter((n) => ids.includes(n.id) && n.full[0] === month).toSorted((x, y) => dayOfYear(x.full) - dayOfYear(y.full));
  if (bloom.length) parts.push(`Cherry blossoms peak in ${andList(bloom.slice(0, 3).map((n) => nameOf(n.id)))} (usually around ${fmtMD(bloom[0].full, "en")}).`);
  const rainy = ids.filter((id) => id !== "sapporo" && rainSeasonsFor(id).plum?.months.includes(month));
  if (rainy.length >= 4) parts.push("It's rainy season, so have a plan for wet days.");
  else if (ids.filter((id) => rainSeasonsFor(id).typhoon?.months.includes(month)).length >= 4) parts.push("It's typhoon season, and flights can be disrupted.");
  if (month === 1) parts.push("Many restaurants and smaller shops close Jan 1–3.");
  if (month === 12) parts.push("Many restaurants and smaller shops close from Dec 29.");
  if (parts.length < 4) {
    const big = s.longWeekends.find((l) => l.days >= 4 && !l.yearEnd);
    if (big) {
      const span = `${mdEn(big.start)}–${big.start.slice(5, 7) === big.end.slice(5, 7) ? Number(big.end.slice(8, 10)) : mdEn(big.end)}`;
      // Golden Week starts with Showa Day (Apr 29) even when the days off in a row are only May 1–5 (Gemini review)
      parts.push(big.names.includes("憲法記念日") ? `Golden Week (Apr 29 to ${mdEn(big.end)}) is busy and pricey.` : `The ${span} long weekend is busier and pricier.`);
    }
  }
  return parts.join(" ");
}

export function monthSummaryEn(month: number): MonthSummaryEn | null {
  const s = monthSummary(month);
  if (!s) return null;
  const name = MONTH_EN[month - 1];
  const cities = s.cities.map((c) => cityEn(c, month));
  const coldest = cityEn(s.coldest, month);
  const warmest = cityEn(s.warmest, month);
  const wear = wearOf(s);
  const headline = headlineEn(s, cities);
  const holidays = s.holidays.map((h) => ({ date: h.date, label: wdEn(h.date), name: holidayNameEn(h.name) }));
  const crowdNote =
    month === 8
      ? "Obon (around Aug 13–16) is not a public holiday, but many people travel to their hometowns, so trains, flights and highways are at their busiest."
      : month === 4
        ? "Golden Week starts with Showa Day on Apr 29 and runs into early May, one of the busiest travel times of the year: book early."
        : null;

  // Search wording: "japan weather in december", "what to wear in japan in march", "temperature in japan in june"
  // Gemini (2026-12-09): 61 characters got cut before "What to Wear"; "by City" dropped, "Temperatures" kept for "temperature in japan in june"
  const title = `Japan Weather in ${name}: Temperatures & What to Wear`;
  const h1 = `Japan in ${name}: weather and what to wear`;
  // Numbers first, about 150 characters so the snippet is not cut off; the full answer is the first line on the page
  const description = `Japan in ${name}: ${coldest.name} ${rangeC(coldest.low, coldest.high)}, ${warmest.name} ${rangeC(warmest.low, warmest.high)}. What to wear, where to go, festivals and holidays in 9 cities (JMA normals).`;

  const rainyCities = cities.filter((c) => c.rainyDays >= 11);
  const snowCities = cities.filter((c) => c.snowDays >= 10);
  const ids = NORTH_TO_SOUTH(s);
  const plum = ids.filter((id) => id !== "sapporo" && rainSeasonsFor(id).plum?.months.includes(month)).map(nameOf);
  const typhoon = ids.filter((id) => rainSeasonsFor(id).typhoon?.months.includes(month)).map(nameOf);
  const where = (xs: string[]) => (xs.length >= 7 ? "in most of Japan" : `in ${andList(xs)}`);
  const faq: FaqItem[] = [
    {
      q: `What is the weather like in Japan in ${name}?`,
      a:
        `It depends a lot on where you go: in ${name} the average low and high run from ${rangeCF(coldest.low, coldest.high)} in ${coldest.name} to ${rangeCF(warmest.low, warmest.high)} in ${warmest.name}. ` +
        `${snowCities.length ? `${andList(snowCities.map((c) => c.name))} ${snowCities.length > 1 ? "see" : "sees"} snow on 10 or more days. ` : ""}` +
        `${rainyCities.length ? `Rain falls on 11 or more days in ${andList(rainyCities.map((c) => c.name))}. ` : ""}` +
        `${plum.length ? `It is rainy season (tsuyu) ${where(plum)}. ` : ""}${typhoon.length ? `It is typhoon season ${where(typhoon)}. ` : ""}` +
        `These are Japan Meteorological Agency 1991–2020 normals (10-year averages for Tokyo, Osaka and Fukuoka), not a forecast.`,
    },
    {
      q: `What should I wear in Japan in ${name}?`,
      a: `Going by the average high and low: ${wear.map((g) => `${andList(g.cities)}, ${g.tier.toLowerCase()}. ${g.summary}`).join(" ")} Check the forecast a week before you leave.`,
    },
    {
      q: `Where is the best place to go in Japan in ${name}?`,
      a: `${headline} ${
        s.comfort.length
          ? `Cities in the comfortable range this month (daytime high ${COMFORT.highMin}–${COMFORT.highMax}°C, nights above ${COMFORT.lowMin}°C, no more than ${COMFORT.rainyMax} rainy days): ${andList(s.comfort.map((c) => nameOf(c.id)))}.`
          : `None of the 9 cities is in the comfortable range this month (daytime high ${COMFORT.highMin}–${COMFORT.highMax}°C, nights above ${COMFORT.lowMin}°C, no more than ${COMFORT.rainyMax} rainy days), so pick by what you want to see.`
      }`,
    },
  ];

  return { month, name, cities, coldest, warmest, wear, features: featuresEn(s), holidays, longWeekends: longsEn(s), crowdNote, headline, title, h1, description, faq };
}

export { MONTHS };

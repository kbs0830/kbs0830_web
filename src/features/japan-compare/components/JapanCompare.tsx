"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useJson } from "@/shared/client/hooks";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { nf, twStamp } from "@/shared/format";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { SITE_URL } from "@/shared/site/site";
import Reveal from "@/shared/ui/Reveal";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import CardDownload from "@/shared/tool-kit/CardDownload";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { bestCashSell } from "@/features/jpy/lib/yen-card";
import { outfitFor } from "@/features/japan-weather/lib/outfit";
import { jpName } from "@/features/leave-planner/lib/labels";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";
import CompareCard, { CARD_H, CARD_W } from "@/features/japan-compare/components/CompareCard";
import { bankName, compareText, kindLabel, ratingText, twLongName, type Text } from "@/features/japan-compare/lib/text";
import {
  DEFAULT_CITIES,
  DEFAULT_DAYS,
  DEFAULT_START,
  MAX_CITIES,
  MAX_DAYS,
  MIN_CITIES,
  MIN_DAYS,
  PRESETS,
  TW_ORIGINS,
  deg,
  extreme,
  fmtDay,
  fmtRange,
  japanCrowd,
  parseCities,
  parseDate,
  parseDays,
  rankValue,
  spansMonths,
  totalFlights,
  tripEnd,
  tripMonth,
  type CompareCity,
  type RankKey,
} from "@/features/japan-compare/lib/compare";

// 春節／228 去日本哪個城市比較器（2026-12-14）：選出發日期與 2～3 個城市，並排看常年氣候、穿著、直飛表定班次、日本假期人潮、匯率，最後做一張可以下載的比較卡。
// 輸入放網址（?d=2027-02-04&n=7&c=fk,sapporo,osaka）可以分享；不存任何訪客資料。
// 網址參數用 useSyncExternalStore 讀、不用 useSearchParams（靜態頁裡後者會讓整頁只輸出 fallback，搜尋引擎看不到比較結果）；伺服器與水合前是預設值。
// 2026-12-15 英文、日文版：同一個元件收 locale，字串在 lib/text.ts（中文那份＝原本的字），城市名／特色／穿著由伺服器端按語言組好（lib/data.ts）。

const noop = () => () => {};
const chip = "min-h-11 min-w-11 shrink-0 rounded-sm border px-3 text-sm outline-hidden focus-visible:border-(--accent)";
const chipOn = "border-(--accent) bg-(--accent) text-(--bg)";
const chipOff = "border-(--field-border) text-(--text) hover:border-(--accent) hover:text-(--accent)";
const field = "min-h-11 rounded-sm border border-(--field-border) bg-(--surface) px-3 text-base sm:text-sm font-light text-(--text) outline-hidden focus-visible:border-(--accent)";
const host = SITE_URL.replace(/^https?:\/\//, "");

const TEMP_MIN = -12;
const TEMP_MAX = 36;
const RAIN_MAX = 24;
const pct = (v: number, lo: number, hi: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;

function Section({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`jcs-${id}`} className="space-y-3">
      <h2 id={`jcs-${id}`} className="font-serif text-xl font-light text-(--text)">
        {title}
      </h2>
      {children}
      {note && <p className="text-xs font-light leading-relaxed text-(--muted)">{note}</p>}
    </section>
  );
}

const rowGrid = "grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1";

function TempRows({ cities, month, t }: { cities: CompareCity[]; month: number; t: Text }) {
  return (
    <div className="space-y-3" data-testid="jc-temp">
      {cities.map((c) => {
        const m = c.months[month - 1];
        return (
          <div key={c.id} className={rowGrid}>
            <span className="text-base text-(--text)">{c.name}</span>
            <span className="min-w-0">
              <span className="relative block h-3 rounded-sm bg-(--surface)">
                <span aria-hidden className="absolute inset-y-0 w-px bg-(--field-border)" style={{ left: pct(0, TEMP_MIN, TEMP_MAX) }} />
                <span aria-hidden className="absolute inset-y-0.5 rounded-sm bg-(--accent)" style={{ left: pct(m.low, TEMP_MIN, TEMP_MAX), width: `calc(${pct(m.high, TEMP_MIN, TEMP_MAX)} - ${pct(m.low, TEMP_MIN, TEMP_MAX)})`, minWidth: 4 }} />
              </span>
              <span className="mt-1 block font-mono text-xs text-(--muted)">{t.tempRange(deg(m.low), deg(m.high))}</span>
            </span>
          </div>
        );
      })}
      <p aria-hidden className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 font-mono text-[11px] text-(--muted)">
        <span />
        <span className="relative block h-4">
          <span className="absolute -translate-x-1/2" style={{ left: pct(0, TEMP_MIN, TEMP_MAX) }}>
            0°
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: pct(20, TEMP_MIN, TEMP_MAX) }}>
            20°
          </span>
          <span className="absolute right-0">{TEMP_MAX}°</span>
        </span>
      </p>
    </div>
  );
}

function RainRows({ cities, month, t }: { cities: CompareCity[]; month: number; t: Text }) {
  return (
    <div className="space-y-3" data-testid="jc-rain">
      {cities.map((c) => {
        const m = c.months[month - 1];
        return (
          <div key={c.id} className={rowGrid}>
            <span className="text-base text-(--text)">{c.name}</span>
            <span className="min-w-0">
              <span className="block h-3 rounded-sm bg-(--surface)">
                <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(m.rainyDays, 0, RAIN_MAX), minWidth: 4 }} />
              </span>
              <span className="mt-1 block font-mono text-xs text-(--muted)">{t.rainText(deg(m.rainyDays), m.snowDays != null && m.snowDays > 0 ? deg(m.snowDays) : null)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OutfitRows({ cities, month, t }: { cities: CompareCity[]; month: number; t: Text }) {
  return (
    <ul className="space-y-3">
      {cities.map((c) => {
        const m = c.months[month - 1];
        const o = m.outfit ?? outfitFor(m.high, m.low);
        return (
          <li key={c.id} className={rowGrid}>
            <span className="self-start pt-0.5 text-base text-(--text)">{c.name}</span>
            <span className="min-w-0 text-sm font-light text-(--text)">
              <span className="mr-2 inline-flex min-h-7 items-center rounded-sm border border-(--accent) px-2 text-xs text-(--accent)">{o.tier}</span>
              {o.summary}
              <span className="mt-1 block text-xs text-(--muted)">{o.items.slice(0, 3).join(t.listSep)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function FlightRows({ cities, t }: { cities: CompareCity[]; t: Text }) {
  const max = Math.max(1, ...cities.flatMap((c) => TW_ORIGINS.map((o) => c.flights[o.code])));
  return (
    <div className="space-y-5" data-testid="jc-flights">
      {cities.map((c) => {
        const total = totalFlights(c);
        return (
          <div key={c.id} className="space-y-1.5">
            <p className="text-base text-(--text)">
              {c.name}
              <span className="ml-2 font-mono text-xs text-(--muted)">
                {c.airports.join(t.airportsSep)}
                {c.id === "kyoto" ? t.kyotoNote : ""}
              </span>
            </p>
            {total === 0 ? (
              <p className="text-sm font-light text-(--muted)">{t.noDirect}</p>
            ) : (
              TW_ORIGINS.map((o) => (
                <div key={o.code} className="grid grid-cols-[3rem_minmax(0,1fr)_4.5rem] items-center gap-x-3">
                  <span className="text-sm font-light text-(--muted)">{t.origin[o.code]}</span>
                  <span className="block h-2.5 rounded-sm bg-(--surface)">
                    <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(c.flights[o.code], 0, max) }} />
                  </span>
                  <span className="text-right font-mono text-xs text-(--text)">{c.flights[o.code] > 0 ? t.perWeekOne(c.flights[o.code]) : "—"}</span>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

function HighlightRows({ cities, month, t }: { cities: CompareCity[]; month: number; t: Text }) {
  return (
    <ul className="space-y-3">
      {cities.map((c) => {
        const hl = c.months[month - 1].highlights;
        return (
          <li key={c.id} className={rowGrid}>
            <span className="self-start pt-0.5 text-base text-(--text)">{c.name}</span>
            <span className="min-w-0 text-sm font-light text-(--text)">
              {hl.length === 0 ? <span className="text-(--muted)">{t.noEvents}</span> : hl.map((x) => <span key={x} className="mb-1 block">{x}</span>)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const RANK_KEYS = ["high", "rain", "flights"] as const;

export default function JapanCompare({ cities: all, scheduleUpdated, scheduleTo, locale = "zh-Hant" }: { cities: CompareCity[]; scheduleUpdated: string; scheduleTo: string; locale?: Locale }) {
  const t = compareText(locale);
  const rankOptions: SortOption<RankKey>[] = RANK_KEYS.map((key) => ({ key, ...t.rankOptions[key] }));
  const search = useSyncExternalStore(noop, () => window.location.search, () => "");
  const q = new URLSearchParams(search);
  const [dPick, setD] = useState<string | null>(null);
  const [nPick, setN] = useState<number | null>(null);
  const [cPick, setC] = useState<CompareCity["id"][] | null>(null);
  const start = dPick ?? parseDate(q.get("d")) ?? DEFAULT_START;
  const days = nPick ?? parseDays(q.get("n")) ?? DEFAULT_DAYS;
  const ids = cPick ?? parseCities(q.get("c")) ?? DEFAULT_CITIES;
  const [sort, setSort] = useSortState("sort", RANK_KEYS, { key: "high", dir: "desc" });
  const rateData = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  const dash = t.dash;

  const sync = (d: string, n: number, c: readonly string[]) => {
    const u = new URLSearchParams(window.location.search);
    u.set("d", d);
    u.set("n", String(n));
    u.set("c", c.join(","));
    history.replaceState(history.state, "", `${window.location.pathname}?${u.toString()}${window.location.hash}`);
  };
  const setStart = (d: string, n: number) => {
    setD(d);
    setN(n);
    sync(d, n, ids);
  };
  const setCities = (c: CompareCity["id"][]) => {
    setC(c);
    sync(start, days, c);
  };
  const toggle = (id: CompareCity["id"]) => {
    if (ids.includes(id)) {
      if (ids.length > MIN_CITIES) setCities(ids.filter((x) => x !== id));
    } else setCities(ids.length >= MAX_CITIES ? [...ids.slice(1), id] : [...ids, id]);
  };

  const byId = new Map(all.map((c) => [c.id, c]));
  const cities = ids.map((id) => byId.get(id)).filter((c): c is CompareCity => c !== undefined);
  const month = tripMonth(start, days);
  const end = tripEnd(start, days);
  const crowd = japanCrowd(start, days);
  const twHit = (TW_LONG[Number(start.slice(0, 4))] ?? []).filter((x) => x.end >= start && x.start <= end);
  const range = fmtRange(start, days, dash);

  const warmest = extreme(cities, (c) => c.months[month - 1].high, "max");
  const coldest = extreme(cities, (c) => c.months[month - 1].high, "min");
  const driest = extreme(cities, (c) => c.months[month - 1].rainyDays, "min");

  const bank = rateData && rateData !== "error" ? bestCashSell(rateData.banks) : null;
  const bankAt = bank && rateData && rateData !== "error" ? (rateData.banks.find((b) => b.name === bank.name)?.at ?? 0) : 0;
  const cardRate = bank ? { bank: bankName(locale, bank.name), rate: bank.rate, stamp: bankAt ? twStamp(bankAt) : "" } : null;

  const rankRows = all.toSorted((a, b) => compareBy((c: CompareCity) => rankValue(c, month, sort.key), sort.dir)(a, b) || a.name.localeCompare(b.name, t.collate));
  const rankMax = Math.max(1, ...all.map((c) => rankValue(c, month, sort.key)));
  const rankText = (c: CompareCity) => {
    const v = rankValue(c, month, sort.key);
    return t.rankText(sort.key, deg(v), v);
  };
  const sources = [...new Set(cities.map((c) => t.src[c.data]))];
  const rating = ratingText(locale, crowd.rating);
  const crowdLine = t.crowdLine(range, rating.note);
  const rate = cardRate ? t.rateLine(nf.format(Math.round(cardRate.rate * 10000)), cardRate.bank, cardRate.stamp) : null;

  return (
    <div className="space-y-10">
      <div data-testid="jc-summary" className="space-y-3 rounded-sm border border-(--accent) bg-(--surface) p-4">
        <p className="font-mono text-xs tracking-wide text-(--accent)">{t.summaryLine(range, days, month)}</p>
        <p className="font-serif text-lg font-light leading-snug text-(--text)">{t.headline(cities.map((c) => c.name).join(t.listSep), warmest?.name ?? null, coldest?.name ?? null)}</p>
        <ul className="space-y-1.5 text-sm font-light text-(--text)">
          <li>{t.liTemp(cities.map((c) => t.tempItem(c.name, deg(c.months[month - 1].low), deg(c.months[month - 1].high))).join(t.tempSep))}</li>
          {driest && <li>{t.liDriest(driest.name, deg(driest.months[month - 1].rainyDays))}</li>}
          <li>{t.liFlights(cities.map((c) => t.flightItem(c.name, c.flights.KHH)).join(t.listSep))}</li>
          <li data-testid="jc-crowd">
            {t.liCrowd}
            <strong className="font-medium">{rating.name}</strong>
            {t.crowdNote(rating.note)}
          </li>
        </ul>
        <p className="text-xs font-light text-(--muted)">{t.disclaimer}</p>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-light text-(--muted)">{t.quickDate}</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t.quickDate}>
            {PRESETS.map((p) => {
              const on = p.start === start && p.days === days;
              return (
                <button key={p.key} type="button" aria-pressed={on} onClick={() => setStart(p.start, p.days)} className={`${chip} ${on ? chipOn : chipOff}`}>
                  {t.presets[p.key] ?? p.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-light text-(--muted)">
              {t.startDate}
              <input
                type="date"
                value={start}
                min="2022-01-01"
                max="2099-12-31"
                onChange={(e) => {
                  const d = parseDate(e.target.value);
                  if (d) setStart(d, days);
                }}
                className={field}
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-light text-(--muted)">
              {t.daysLabel}
              <select value={days} onChange={(e) => setStart(start, Number(e.target.value))} className={field}>
                {Array.from({ length: MAX_DAYS - MIN_DAYS + 1 }, (_, i) => MIN_DAYS + i).map((n) => (
                  <option key={n} value={n}>
                    {t.daysOpt(n)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {(spansMonths(start, days) || twHit.length > 0) && (
            <p className="text-xs font-light text-(--muted)">
              {twHit.length > 0 && <>{t.twHit(twHit.map((x) => `${twLongName(locale, x.name)} ${fmtDay(x.start)}${dash}${fmtDay(x.end)}`).join(t.listSep))}</>}
              {twHit.length > 0 && locale === "en" && " "}
              {spansMonths(start, days) && <>{t.spans(month)}</>}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-light text-(--muted)">{t.pickCities(MIN_CITIES, MAX_CITIES, ids.length)}</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t.pickCitiesAria}>
            {all.map((c) => {
              const on = ids.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} className={`${chip} ${on ? chipOn : chipOff}`}>
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <Section id="temp" title={t.tempTitle} note={t.tempNote}>
        <TempRows cities={cities} month={month} t={t} />
      </Section>
      <Section id="rain" title={t.rainTitle} note={t.rainNote}>
        <RainRows cities={cities} month={month} t={t} />
      </Section>
      <Section id="outfit" title={t.outfitTitle} note={t.outfitNote}>
        <OutfitRows cities={cities} month={month} t={t} />
      </Section>
      <Section id="crowd" title={t.crowdTitle}>
        <p className="text-sm font-light text-(--text)">
          {crowdLine.pre}
          <strong className="font-medium">{rating.name}</strong>
          {crowdLine.post}
        </p>
        {crowd.periods.length > 0 ? (
          <ul className="space-y-1 text-sm font-light text-(--text)" data-testid="jc-periods">
            {crowd.periods.map((p) => (
              <li key={p.start}>
                {t.periodLine(
                  kindLabel(locale, p.kind),
                  fmtDay(p.start),
                  fmtDay(p.end),
                  p.overlap,
                  p.names.length > 0 ? p.names.map((n) => jpName(locale === "en" ? "en" : "zh", n)).join(t.listSep) : null,
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm font-light text-(--muted)">{t.noPeriods}</p>
        )}
        <p className="text-xs font-light text-(--muted)">{t.crowdFoot}</p>
      </Section>
      <Section id="flights" title={t.flightsTitle} note={t.flightsNote(scheduleUpdated, scheduleTo)}>
        <FlightRows cities={cities} t={t} />
      </Section>
      <Section id="events" title={t.eventsTitle} note={t.eventsNote}>
        <HighlightRows cities={cities} month={month} t={t} />
      </Section>

      <Reveal>
        <Section id="rate" title={t.rateTitle}>
          {rate ? (
            <p className="text-sm font-light text-(--text)" data-testid="jc-rate">
              {rate.pre}
              <strong className="font-medium">{rate.ntd}</strong>
              {rate.post}
            </p>
          ) : (
            <p className="text-sm font-light text-(--muted)">{rateData === null ? t.rateLoading : t.rateFail}</p>
          )}
          <p className="text-xs font-light text-(--muted)">
            {t.rateSource.pre}
            <a href={localeHref(locale, "/tools/jpy")} className="text-(--accent) underline underline-offset-4">
              {t.rateSource.link}
            </a>
            {t.rateSource.post}
          </p>
        </Section>
      </Reveal>

      <Reveal>
        <Section id="card" title={t.cardTitle} note={t.cardNote}>
          <div className="space-y-3">
            <CompareCard cities={cities} month={month} start={start} days={days} rating={crowd.rating} rate={cardRate} host={host} locale={locale} />
            <CardDownload svgId="jc-card" file={`japan-compare-${start}`} width={CARD_W * 2} height={CARD_H * 2} locale={locale} />
          </div>
        </Section>
      </Reveal>

      <Reveal>
        <Section id="rank" title={t.rankTitle(all.length)} note={t.rankNote(month, MAX_CITIES)}>
          <SortControl options={rankOptions} value={sort} onChange={setSort} locale={locale} />
          <ol className="space-y-1.5" data-testid="jc-rank">
            {rankRows.map((c) => {
              const on = ids.includes(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(c.id)}
                    className={`grid min-h-11 w-full grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] items-center gap-x-3 rounded-sm border px-3 text-left outline-hidden focus-visible:border-(--accent) ${on ? "border-(--accent) bg-(--surface)" : "border-(--border) hover:border-(--field-border)"}`}
                  >
                    <span className="text-sm text-(--text)">
                      {c.name}
                      {on && <span className="sr-only">{t.comparing}</span>}
                    </span>
                    <span className="block h-2.5 rounded-sm bg-(--surface)">
                      <span className="block h-full rounded-sm bg-(--accent)" style={{ width: pct(Math.max(0, rankValue(c, month, sort.key)), 0, sort.key === "high" ? Math.max(rankMax, 1) : rankMax) }} />
                    </span>
                    <span className="text-right font-mono text-xs text-(--text)">{rankText(c)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="text-xs font-light text-(--muted)">{t.sources(sources.join(t.sourceSep))}</p>
        </Section>
      </Reveal>
    </div>
  );
}

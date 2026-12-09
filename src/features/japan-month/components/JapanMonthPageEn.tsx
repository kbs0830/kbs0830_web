import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import { breadcrumbLd, faqPageLd } from "@/shared/site/json-ld";
import { COMFORT } from "@/features/japan-weather/lib/city-guide";
import { MONTH_YEAR, SCALE } from "@/features/japan-month/lib/japan-month";
import { monthPathEn, monthSummaryEn, MONTHS, rangeC, rangeF, type CityMonthEn, type MonthSummaryEn } from "@/features/japan-month/lib/japan-month-en";

// "Japan in <month>" English pages (2026-12-09). Separate from the Chinese JapanMonthPage.tsx on purpose: the Chinese pages are in a
// title/CTR experiment until 12/22 and must not change, and the English audience is overseas visitors (no Kaohsiung band, no flights
// from Taiwan). All text is computed in features/japan-month/lib/japan-month-en.ts. Server Component, no JS. One column on phones, two from 1024px.

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const pct = (t: number) => `${(((t - SCALE.min) / (SCALE.max - SCALE.min)) * 100).toFixed(2)}%`;
const between = (a: number, b: number) => ({ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` });
const r = (n: number) => Math.round(n);
/** "−10 to 36°C": the shared scale of every bar */
const scale = `${String(SCALE.min).replace("-", "−")} to ${SCALE.max}°C`;

/** One city's bar: pale band = comfortable daytime highs, dark bar = this city's average low to high, thin line = 0°C. Numbers are always written out */
function TempRow({ c, month }: { c: CityMonthEn; month: string }) {
  const extra = [c.snowDays >= 3 ? `snow ~${r(c.snowDays)} days` : "", c.rainyDays >= 11 ? `rain ~${r(c.rainyDays)} days` : ""].filter(Boolean);
  return (
    <li>
      <Link href={c.href as Route} data-track={`japan-month-city-${c.id}`} className="group block rounded-sm py-2 -mx-2 px-2 transition-colors hover:bg-(--surface)">
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-[15px] font-light text-(--text) group-hover:text-(--accent)">
            {c.name}
            <span className="ml-2 text-xs text-(--muted)">{c.tier}</span>
          </span>
          <span className="shrink-0 font-mono text-xs text-(--text) tabular-nums">{rangeC(c.low, c.high)}</span>
        </div>
        <div role="img" aria-label={`${c.name} in ${month}: average low ${c.low}°C, high ${c.high}°C`} className="relative mt-2 h-2.5 rounded-full bg-(--surface)">
          <span aria-hidden className="absolute top-0 h-full bg-(--accent-light)" style={between(COMFORT.highMin, COMFORT.highMax)} />
          <span aria-hidden className="absolute top-0 h-full rounded-full bg-(--accent)" style={between(c.low, c.high)} />
          <span aria-hidden className="absolute -top-0.5 h-3.5 w-px bg-(--muted)/50" style={{ left: pct(0) }} />
        </div>
        <p className="mt-1 flex justify-between gap-3 font-mono text-[11px] text-(--muted) tabular-nums">
          <span>{extra.join(" · ")}</span>
          <span className="shrink-0">{rangeF(c.low, c.high)}</span>
        </p>
      </Link>
    </li>
  );
}

function Wear({ s }: { s: MonthSummaryEn }) {
  return (
    <section aria-labelledby="jm-wear">
      <h2 id="jm-wear" className={h2}>What to wear</h2>
      <ul className="space-y-4">
        {s.wear.map((g) => (
          <li key={g.tier} className="border-l-2 border-(--accent) pl-3">
            <p className="text-[15px] text-(--text)">{g.tier}</p>
            <p className="text-sm font-light text-(--text)">{g.cities.join(" · ")}</p>
            <p className="mt-1 text-sm font-light text-(--muted) leading-relaxed text-pretty">{g.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Page tail: previous / next month → FAQ, collapsed → one line of sources */
function Footer({ s }: { s: MonthSummaryEn }) {
  const prev = s.month === 1 ? 12 : s.month - 1;
  const next = s.month === 12 ? 1 : s.month + 1;
  const name = (m: number) => monthSummaryEn(m)!.name;
  const a = "inline-flex min-h-11 items-center text-sm font-light text-(--accent)";
  return (
    <footer className="mt-8 border-t border-(--border) pt-2">
      <nav aria-label="Other months" className="flex items-center justify-between gap-2">
        <Link href={monthPathEn(prev) as Route} data-track="japan-month-prev" className={a}>
          ← {name(prev)}
        </Link>
        <Link href={monthPathEn(next) as Route} data-track="japan-month-next" className={a}>
          {name(next)} →
        </Link>
      </nav>
      <JsonLd data={faqPageLd(s.faq, "en")} />
      <section aria-labelledby="tool-faq-title" className="divide-y divide-(--border) border-y border-(--border)">
        <h2 id="tool-faq-title" className="sr-only">FAQ</h2>
        {s.faq.map((it) => (
          <details key={it.q} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{it.q}</span>
              <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <p className="pb-3 text-xs font-light text-(--muted) leading-relaxed text-pretty">{it.a}</p>
          </details>
        ))}
      </section>
      <p className="mt-3 text-[11px] font-light text-(--muted) leading-relaxed">
        Sources: Japan Meteorological Agency 1991–2020 climate normals (Tokyo, Osaka and Fukuoka: Open-Meteo 10-year averages), Cabinet Office national holidays. Averages, not a forecast.
      </p>
    </footer>
  );
}

export function JapanMonthPageEn({ month }: { month: number }) {
  const s = monthSummaryEn(month)!;
  const specials = s.features.filter((f) => f.kind !== "city");
  const cityFeatures = s.features.filter((f) => f.kind === "city");
  return (
    <PageShell locale="en" backHref={"/en/tools/japan-month" as Route} backLabel="Japan by month" eyebrow="Tools · Japan by Month" title={s.h1} intro={null}>
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/en" },
          { name: "Tools", path: "/en/tools" },
          { name: "Japan by month", path: "/en/tools/japan-month" },
          { name: s.name, path: monthPathEn(month) },
        ])}
      />
      <p className="max-w-3xl text-lg font-light text-(--text) leading-relaxed text-pretty sm:text-xl">{s.headline}</p>
      <p className="mt-2 max-w-3xl text-xs font-light text-(--muted) leading-relaxed">
        Averages for 9 cities from north to south, not a forecast; holiday dates are for {MONTH_YEAR}. Tap a city for its own {s.name} page.
      </p>

      <div className="mt-6 gap-x-14 lg:grid lg:grid-cols-2">
        <section aria-labelledby="jm-temp">
          <h2 id="jm-temp" className={h2}>Temperature by city</h2>
          <ul className="divide-y divide-(--border)/60">
            {s.cities.map((c) => (
              <TempRow key={c.id} c={c} month={s.name} />
            ))}
          </ul>
          <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
            Dark bar = average low to high. Pale band = comfortable daytime highs ({COMFORT.highMin}–{COMFORT.highMax}°C). Thin line = 0°C. Every month uses the same scale ({scale}), so you can compare months
            directly.
          </p>
        </section>

        <div className="mt-8 lg:mt-0">
          <Wear s={s} />

          <section aria-labelledby="jm-features" className="mt-8">
            <h2 id="jm-features" className={h2}>Highlights this month</h2>
            {s.features.length === 0 ? (
              <p className="text-sm font-light text-(--muted)">No big seasonal events to plan around; weather and crowds are fairly steady.</p>
            ) : (
              <ul className="space-y-2.5 text-[15px] font-light text-(--text) leading-relaxed">
                {specials.map((f) => (
                  <li key={f.text}>
                    {f.text}.
                    {f.href && (
                      <>
                        {" "}
                        <Link href={f.href as Route} data-track={`japan-month-feature-${f.kind}`} className={`${link} inline-block py-1.5 text-sm`}>
                          {f.linkLabel}
                        </Link>
                      </>
                    )}
                  </li>
                ))}
                {cityFeatures.map((f) => (
                  <li key={f.text}>{f.text}.</li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">Blossom, autumn-leaf and rainy-season timing varies by year, so these are the usual dates. Check with the organizers for each year&apos;s event schedule.</p>
          </section>

          <section aria-labelledby="jm-holidays" className="mt-8">
            <h2 id="jm-holidays" className={h2}>Holidays and crowds</h2>
            {s.longWeekends.length > 0 ? (
              <ul className="space-y-2.5 text-[15px] font-light text-(--text) leading-relaxed">
                {s.longWeekends.map((l) => (
                  <li key={l.start}>
                    {l.nickname && <span className="mr-1.5 text-(--accent)">{l.nickname}</span>}
                    {l.label}
                    <span className="block text-xs text-(--muted)">
                      {l.names.length ? `${l.names.join(", ")}: ` : ""}flights and hotels cost more, and sights and trains are busier
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm font-light text-(--muted) leading-relaxed">No long weekends (3 days or more) in {MONTH_YEAR}, so crowds are lighter.</p>
            )}
            {s.crowdNote && <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">{s.crowdNote}</p>}
            {s.holidays.length > 0 && <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">Public holidays: {s.holidays.map((h) => `${h.label} (${h.name})`).join("; ")}</p>}
            <Link href={"/en/tools/jp-holidays" as Route} data-track="japan-month-holidays" className={`${link} inline-block py-2 text-sm`}>
              Long weekends in any year →
            </Link>
          </section>
        </div>
      </div>

      <Footer s={s} />
    </PageShell>
  );
}

/** Index: one card per month, the first-screen answer plus a bar from the coldest city's low to the warmest city's high */
export function JapanMonthIndexEn() {
  const all = MONTHS.map((m) => monthSummaryEn(m)!);
  return (
    <PageShell
      locale="en"
      backHref={"/en/tools" as Route}
      backLabel="All tools"
      eyebrow="Tools · Japan by Month"
      title="Japan by month: weather and what to wear"
      intro="Pick a month: average temperatures in 9 cities from Sapporo to Okinawa, what to wear, cherry blossoms and festivals, and Japanese holidays to avoid."
    >
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/en" }, { name: "Tools", path: "/en/tools" }, { name: "Japan by month", path: "/en/tools/japan-month" }])} />
      <ul className="grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((s) => (
          <li key={s.month}>
            <Link href={monthPathEn(s.month) as Route} data-track={`japan-month-index-${s.month}`} className="group block h-full rounded-sm border-b border-(--border) py-4 transition-colors hover:bg-(--surface) sm:px-3 sm:-mx-3">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-2xl font-light text-(--text) group-hover:text-(--accent)">{s.name}</span>
                <span className="font-mono text-xs text-(--muted) tabular-nums">{rangeC(s.coldest.low, s.warmest.high)}</span>
              </span>
              <span aria-hidden className="relative mt-2 block h-1.5 rounded-full bg-(--surface)">
                <span className="absolute top-0 h-full rounded-full bg-(--accent)/70" style={between(s.coldest.low, s.warmest.high)} />
                <span className="absolute -top-0.5 h-2.5 w-px bg-(--muted)/50" style={{ left: pct(0) }} />
              </span>
              <span className="mt-2 block text-sm font-light text-(--muted) leading-relaxed text-pretty">{s.headline}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-[11px] font-light text-(--muted) leading-relaxed">
        The bar runs from the coldest city&apos;s average low to the warmest city&apos;s average high (scale {scale}, line = 0°C). Japan Meteorological Agency normals and Open-Meteo
        10-year averages, not a forecast. One city across the whole year:{" "}
        <Link href={"/en/tools/japan-weather" as Route} data-track="japan-month-index-weather" className={link}>
          Japan weather by city
        </Link>
        .
      </p>
    </PageShell>
  );
}

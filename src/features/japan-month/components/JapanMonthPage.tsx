import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import Phrase from "@/shared/ui/Phrase";
import { breadcrumbLd, faqPageLd } from "@/shared/site/json-ld";
import { MONTH_YEAR, monthPath, monthSummary, MONTHS, SCALE, type CityMonth, type MonthSummary } from "@/features/japan-month/lib/japan-month";

// 「日本 X 月去哪裡、穿什麼」月份總覽頁（2026-12-07）：資料與文字全部在 features/japan-month/lib/japan-month.ts 算，這裡只排版。
// Server Component，沒有 JS。手機單欄、桌機 ≥1024 溫度橫條與「本月特色」分兩欄。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const pct = (t: number) => `${(((t - SCALE.min) / (SCALE.max - SCALE.min)) * 100).toFixed(2)}%`;
const r = (n: number) => Math.round(n);

/** 一個城市的溫度橫條：淺色底帶＝高雄同月平均高低溫，深色條＝這個城市；數字一定寫出來，不只靠顏色 */
function TempRow({ c, month }: { c: CityMonth; month: number }) {
  return (
    <li>
      <Link href={c.href as Route} data-track={`japan-month-city-${c.id}`} className="group block rounded-sm py-2 -mx-2 px-2 transition-colors hover:bg-(--surface)">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-light text-(--text) group-hover:text-(--accent)">
            {c.zh}
            <span className="ml-2 text-xs text-(--muted)">{c.tier}</span>
          </span>
          <span className="shrink-0 font-mono text-xs text-(--text) tabular-nums">
            {r(c.low)}～{r(c.high)}°C
          </span>
        </div>
        <div role="img" aria-label={`${c.zh} ${month} 月平均最低 ${c.low}°C、最高 ${c.high}°C；高雄 ${r(c.kaohsiung.low)}～${r(c.kaohsiung.high)}°C`} className="relative mt-2 h-2.5 rounded-full bg-(--surface)">
          <span aria-hidden className="absolute top-0 h-full bg-(--border)" style={{ left: pct(c.kaohsiung.low), width: `calc(${pct(c.kaohsiung.high)} - ${pct(c.kaohsiung.low)})` }} />
          <span aria-hidden className="absolute top-0 h-full rounded-full bg-(--accent)" style={{ left: pct(c.low), width: `calc(${pct(c.high)} - ${pct(c.low)})` }} />
          <span aria-hidden className="absolute -top-0.5 h-3.5 w-px bg-(--muted)/50" style={{ left: pct(0) }} />
        </div>
        <p className="mt-1.5 hidden text-xs font-light text-(--muted) leading-relaxed sm:block">
          {c.summary}
          {c.snowDays >= 3 ? ` 雪日數約 ${r(c.snowDays)} 天。` : ""}
          {c.rainyDays >= 11 ? ` 下雨約 ${r(c.rainyDays)} 天。` : ""}
        </p>
      </Link>
    </li>
  );
}

function Flights({ s }: { s: MonthSummary }) {
  return (
    <section className="mt-8" aria-labelledby="jm-flights">
      <h2 id="jm-flights" className={h2}>從台灣飛過去多久 · Flights</h2>
      <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {s.cities.map((c) => {
          const d = c.direct;
          return (
            <li key={c.id} className="border-b border-(--border) py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-light text-(--text)">{c.zh}</span>
                <span className="font-mono text-xs text-(--muted)">{d.airport}</span>
              </div>
              {d.from ? (
                <p className="mt-1 text-sm font-light text-(--text) leading-relaxed">
                  {d.from.sn}直飛{d.time}，每週 {d.weekly} 班
                  <span className="block text-xs text-(--muted)">{d.airlines.join("、")}</span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-light text-(--muted) leading-relaxed">表定裡沒有台灣直飛{d.time ? `（桃園到${c.zh}約 ${d.time.replace("約 ", "")}，要轉機）` : "，要轉機"}</p>
              )}
              {d.slug && (
                <Link href={`/tools/airport-distance/${d.slug}` as Route} data-track={`japan-month-flight-${c.id}`} className={`${link} inline-block py-2 text-xs`}>
                  距離與班次 →
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">高雄優先、其次桃園；班次是交通部 TDX 航空表定的每週平均，時間是直線距離估的飛行時間。</p>
    </section>
  );
}

/** 頁尾只一區：接著看（最多 2 個連結一行）→ FAQ 預設收合（2 題）→ 出處一行小字 */
function Footer({ month, faq }: { month: number; faq: MonthSummary["faq"] }) {
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  const a = "inline-flex min-h-11 items-center text-sm font-light text-(--accent)";
  return (
    <footer className="mt-8 border-t border-(--border) pt-2">
      <nav aria-label="接著看" className="flex items-center justify-between gap-2">
        <Link href={monthPath(prev) as Route} data-track="japan-month-prev" className={a}>
          ← {prev} 月
        </Link>
        <Link href={monthPath(next) as Route} data-track="japan-month-next" className={a}>
          {next} 月 →
        </Link>
      </nav>
      <JsonLd data={faqPageLd(faq, "zh-Hant")} />
      <section aria-labelledby="tool-faq-title" className="divide-y divide-(--border) border-y border-(--border)">
        <h2 id="tool-faq-title" className="sr-only">常見問答</h2>
        {faq.map((it) => (
          <details key={it.q} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{it.q}</span>
              <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <p className="pb-3 text-xs font-light text-(--muted) leading-relaxed text-pretty">{it.a}</p>
          </details>
        ))}
      </section>
      <p className="mt-3 text-[11px] font-light text-(--muted) leading-relaxed">出處：日本氣象廳平年値 1991～2020（福岡、大阪、東京為 Open-Meteo 近 10 年平均）、內閣府國民の祝日、交通部 TDX 航空表定；平均值，不是預報。</p>
    </footer>
  );
}

export function JapanMonthPage({ month }: { month: number }) {
  const s = monthSummary(month)!;
  const specials = s.features.filter((f) => f.kind !== "city");
  const cityFeatures = s.features.filter((f) => f.kind === "city");
  return (
    <PageShell backHref={"/tools/japan-month" as Route} backLabel="日本幾月去" eyebrow="Tools · Japan by Month" title={<Phrase>{`${month} 月去日本：去哪裡、穿什麼`}</Phrase>} intro={null}>
      <JsonLd data={breadcrumbLd([{ name: "首頁", path: "/" }, { name: "小工具", path: "/tools" }, { name: "日本幾月去", path: "/tools/japan-month" }, { name: `${month} 月`, path: monthPath(month) }])} />
      <p className="max-w-3xl text-lg font-light text-(--text) leading-relaxed text-pretty sm:text-xl">{s.headline}</p>
      <p className="mt-2 max-w-3xl text-xs font-light text-(--muted) leading-relaxed">
        9 個城市的氣象廳平年值，不是預報；連假用 {MONTH_YEAR} 年的日期。下面每一項都連到那個城市這個月的天氣與穿搭頁。
      </p>

      <div className="mt-6 gap-x-14 lg:grid lg:grid-cols-2">
        <section aria-labelledby="jm-temp">
          <h2 id="jm-temp" className={h2}>9 城平均氣溫與穿著 · Temperature</h2>
          <ul className="divide-y divide-(--border)/60">
            {s.cities.map((c) => (
              <TempRow key={c.id} c={c} month={month} />
            ))}
          </ul>
          <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
            深色條＝當地平均最低到最高溫，淺色底帶＝高雄同月，細線＝0°C，刻度 {SCALE.min}～{SCALE.max}°C 全年共用，換月份可以直接比。由北到南排列。
          </p>
        </section>

        <div className="mt-8 lg:mt-0">
          <section aria-labelledby="jm-features">
            <h2 id="jm-features" className={h2}>這個月的特色 · Highlights</h2>
            {s.features.length === 0 ? (
              <p className="text-sm font-light text-(--muted)">這個月沒有特別要排進行程的季節活動，氣溫與人潮相對平穩。</p>
            ) : (
              <ul className="space-y-2.5 text-[15px] font-light text-(--text) leading-relaxed">
                {specials.map((f) => (
                  <li key={f.text}>
                    ・{f.text}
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
                  <li key={f.text}>・{f.text}</li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">花期、紅葉、梅雨會隨年份變動，寫的是「通常」；活動只列每年固定的日期，實際日程請看主辦單位公告。</p>
          </section>

          <section aria-labelledby="jm-holidays" className="mt-8">
            <h2 id="jm-holidays" className={h2}>日本連假（想避開人潮看這裡）· Holidays</h2>
            {s.longWeekends.length > 0 ? (
              <ul className="space-y-2.5 text-[15px] font-light text-(--text) leading-relaxed">
                {s.longWeekends.map((l) => (
                  <li key={l.start}>
                    ・{l.label}
                    <span className="block text-xs text-(--muted)">{l.names.join("、")}：機票、住宿較貴，景點與電車人多</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm font-light text-(--muted) leading-relaxed">{MONTH_YEAR} 年這個月沒有 3 天以上的連假，人潮相對少。</p>
            )}
            {s.holidays.length > 0 && <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">國定假日：{s.holidays.map((h) => `${h.label}${h.name}`).join("、")}</p>}
            <Link href="/tools/jp-holidays" data-track="japan-month-holidays" className={`${link} inline-block py-2 text-sm`}>
              查任何一年的連假 →
            </Link>
          </section>
        </div>
      </div>

      <Flights s={s} />
      <Footer month={month} faq={s.faq} />
    </PageShell>
  );
}

/** 索引頁：12 個月各一張卡，一句結論＋9 城高低溫範圍 */
export function JapanMonthIndex() {
  const all = MONTHS.map((m) => monthSummary(m)!);
  return (
    <PageShell backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Japan by Month" title={<Phrase>日本幾月去最好、穿什麼</Phrase>} intro="1～12 月各一頁：9 個城市的平均氣溫與穿著、這個月的活動、日本連假、從台灣直飛多久。挑一個月看。">
      <JsonLd data={breadcrumbLd([{ name: "首頁", path: "/" }, { name: "小工具", path: "/tools" }, { name: "日本幾月去", path: "/tools/japan-month" }])} />
      <ul className="grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((s) => (
          <li key={s.month}>
            <Link href={monthPath(s.month) as Route} data-track={`japan-month-index-${s.month}`} className="group block h-full rounded-sm border-b border-(--border) py-4 transition-colors hover:bg-(--surface) sm:px-3 sm:-mx-3">
              <span className="font-serif text-2xl font-light text-(--text) group-hover:text-(--accent)">{s.month} 月</span>
              <span className="ml-3 font-mono text-xs text-(--muted)">
                {r(s.coldest.low)}～{r(s.warmest.high)}°C
              </span>
              <span className="mt-2 block text-sm font-light text-(--muted) leading-relaxed text-pretty">{s.headline.replace(/^\d+ 月去日本：/, "")}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-[11px] font-light text-(--muted) leading-relaxed">出處：日本氣象廳平年値與 Open-Meteo 近 10 年平均，不是預報。想看單一城市一整年：<Link href="/tools/japan-weather" data-track="japan-month-index-weather" className={link}>日本天氣與穿搭</Link>。</p>
    </PageShell>
  );
}

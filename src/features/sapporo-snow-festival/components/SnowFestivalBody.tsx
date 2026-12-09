import Link from "next/link";
import SunStrip from "@/features/japan-weather/components/SunStrip";
import { toolPath } from "@/shared/registry/tool-en";
import { MONTH_EN } from "@/features/japan-weather/lib/city-guide-en";
import { SNOW_SOURCES, SNOW_UPDATED, CNY, CNY_DAYS, FESTIVAL_DAYS, JP_HOLIDAY_DAYS, OVERLAP_DAYS, WINTER_MONTHS, md, rangeText, wk } from "@/features/sapporo-snow-festival/lib/sapporo-snow-festival";
import type { Locale } from "@/shared/i18n/config";

// 2027 札幌雪祭 × 春節連假（2026-12-02）。手機第一屏：兩個日期區間＋8 格日曆（雪祭／春節／日本國定假日）＋重疊天數。
// 資料與規則在 features/sapporo-snow-festival/lib/sapporo-snow-festival.ts；天氣與日出日落直接讀札幌每月頁的同一份資料。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "text-sm font-normal text-(--text) tracking-wide";
const card = "border border-(--border) rounded-sm bg-(--surface) px-4 py-4";
const tile = "flex min-h-11 items-center border border-(--border) rounded-sm bg-(--surface) px-4 text-sm font-light hover:border-(--accent) transition-colors";

export default function SnowFestivalBody({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const p = (zh: string) => toolPath(locale, zh);
  const rows = [
    { key: "fest", label: en ? "Sapporo Snow Festival" : "札幌雪祭", sub: rangeText(FESTIVAL_DAYS[0], FESTIVAL_DAYS.at(-1)!, en), set: FESTIVAL_DAYS, cls: "bg-(--accent) text-white" },
    { key: "cny", label: en ? "Taiwan Lunar New Year holiday" : "台灣春節連假", sub: rangeText(CNY.start, CNY.end, en), set: CNY_DAYS, cls: "bg-(--accent-light) text-(--accent)" },
    { key: "jp", label: en ? "Japan national holiday" : "日本國定假日", sub: en ? "Feb 11 only" : "只有 2/11", set: JP_HOLIDAY_DAYS, cls: "bg-(--surface) text-(--text) border border-(--accent)" },
  ];
  const links = [
    { href: "/tools/airport-distance/tpe-cts", zh: "桃園 → 新千歲：距離與飛行時間", en: "Taoyuan → New Chitose: distance & flight time" },
    { href: "/tools/airport-distance/khh-cts", zh: "高雄 → 新千歲：距離與飛行時間", en: "Kaohsiung → New Chitose: distance & flight time" },
    { href: "/tools/direct-flights-japan/tpe", zh: "桃園直飛日本總表", en: "Direct flights to Japan from Taoyuan" },
    { href: "/tools/direct-flights-japan/khh", zh: "高雄直飛日本總表", en: "Direct flights to Japan from Kaohsiung" },
    { href: "/tools/airport-to-city/cts", zh: "新千歲機場到札幌市區", en: "New Chitose Airport to Sapporo" },
    { href: "/tools/jp-holidays", zh: "日本祝日・連假", en: "Japan holidays & long weekends" },
  ];
  return (
    <>
      <p className="text-xs text-(--muted) font-light">{en ? `Checked: ${SNOW_UPDATED}` : `資料查證日：${SNOW_UPDATED}`}</p>

      <section aria-labelledby="snow-dates" className="mt-3">
        <h2 id="snow-dates" className="sr-only">{en ? "2027 festival dates and Lunar New Year" : "2027 雪祭日期與春節連假"}</h2>
        <div className={card}>
          <p className="font-mono text-xs text-(--muted)">2027</p>
          <p className="mt-1 text-base font-normal text-(--text) text-balance">
            {en ? `The whole ${CNY_DAYS.length}-day Lunar New Year holiday falls inside the festival.` : `春節連假 ${CNY_DAYS.length} 天整段都在雪祭期間內。`}
          </p>
          <div className="mt-4 grid grid-cols-8 gap-1" role="list" aria-label={en ? "Feb 4 to Feb 11" : "2/4 到 2/11"}>
            {FESTIVAL_DAYS.map((d) => (
              <div key={d} role="listitem" className="rounded-sm border border-(--border) bg-(--bg) px-0 py-1.5 text-center">
                <div className="font-mono text-[15px] leading-none text-(--text)">{md(d).split("/")[1]}</div>
                <div className="mt-1 text-[11px] text-(--muted)">{wk(d, en)}</div>
                <div className="mt-1.5 grid gap-0.5" aria-hidden>
                  {rows.map((r) => (
                    <span key={r.key} className={`mx-auto block h-1.5 w-4/5 rounded-full ${r.set.includes(d) ? (r.key === "fest" ? "bg-(--accent)" : r.key === "cny" ? "bg-(--accent)/40" : "bg-(--text)") : "bg-transparent"}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <dl className="mt-4 grid gap-2.5">
            {rows.map((r) => (
              <div key={r.key} className="flex items-baseline justify-between gap-3 text-sm font-light">
                <dt className="flex items-center gap-2 text-(--text)">
                  <span aria-hidden className={`inline-block h-1.5 w-4 rounded-full ${r.key === "fest" ? "bg-(--accent)" : r.key === "cny" ? "bg-(--accent)/40" : "bg-(--text)"}`} />
                  {r.label}
                </dt>
                <dd className="text-right font-mono text-xs text-(--muted)">{r.sub}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm font-light text-(--text) leading-relaxed text-pretty">
            {en
              ? `Overlap: ${OVERLAP_DAYS.length} days (Feb 4 to Feb 10). Japan is on a normal week during Taiwan's holiday: only Feb 11, the last festival day, is a national holiday in Japan (National Foundation Day).`
              : `重疊 ${OVERLAP_DAYS.length} 天（2/4～2/10）。台灣放假的這一週日本是一般的一週：只有雪祭最後一天 2/11 是日本國定假日（建國記念の日）。`}
          </p>
        </div>
        <p className="mt-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en
            ? "Dates come from the festival's official site, which lists the same dates for the Odori, Tsudome and Susukino sites. The site says venue details (sculptures, events, hours) are updated from mid-December, so check again then. The Lunar New Year dates follow the Taiwan DGPA 2027 calendar."
            : "雪祭日期取自官方網站，大通、つどーむ、すすきの三個會場同一組日期。官網說各會場的雪像、活動、時間內容 12 月中旬起更新，到時請再看一次。春節日期依行政院人事行政總處 2027 年辦公日曆。"}
        </p>
        <p className="mt-2 text-xs text-(--muted) font-light">
          {en ? "Sources: " : "官方來源："}
          {[SNOW_SOURCES.top, SNOW_SOURCES.odori, SNOW_SOURCES.tsudome, SNOW_SOURCES.tw, SNOW_SOURCES.cao].map((s, k) => (
            <span key={s.url}>
              {k > 0 && (en ? ", " : "、")}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3.5`}>{en ? s.labelEn : s.label}</a>
            </span>
          ))}
        </p>
      </section>

      <section aria-labelledby="snow-weather" className="mt-12">
        <h2 id="snow-weather" className={h2}>{en ? "Sapporo December to February: weather and what to wear" : "札幌 12～2 月：天氣與穿著"}</h2>
        <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en ? "Average temperatures from the Japan Meteorological Agency 1991–2020 normals (not a forecast); sunrise and sunset are for the 15th of each month, in Japan time." : "平均氣溫是日本氣象廳 1991～2020 平年值（不是預報）；日出日落是各月 15 日、日本時間。"}
        </p>
        <ul className="mt-4 grid gap-4">
          {[...WINTER_MONTHS].sort((a, b) => (a.month === 12 ? -1 : b.month === 12 ? 1 : a.month - b.month)).map((m) => (
            <li key={m.month} className={`${card} min-w-0 break-words`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-base font-normal text-(--text)">{en ? MONTH_EN[m.month - 1] : `${m.month} 月`}{m.month === 2 && <span className="ml-2 text-xs text-(--accent)">{en ? "festival month" : "雪祭"}</span>}</h3>
                <span className="font-mono text-sm text-(--text)">{m.low}～{m.high}°C</span>
              </div>
              <p className="mt-2 text-sm font-light text-(--text) leading-relaxed text-pretty">
                {en ? `${m.tierEn}. ${m.summaryEn}` : `${m.tier}：${m.summary}`}
                {m.snowDays ? (en ? ` About ${m.snowDays} snow days a month.` : `平均每月約 ${m.snowDays} 個下雪日。`) : ""}
              </p>
              <div className="mt-3"><SunStrip sun={m.sun} locale={locale} /></div>
              <Link href={p(`/tools/sapporo-weather/${m.month}`)} className={`${link} mt-1 inline-block py-3 text-sm font-light`}>
                {en ? `Sapporo in ${MONTH_EN[m.month - 1]}: full details` : `札幌 ${m.month} 月天氣與穿著完整頁`}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm font-light text-(--text) leading-relaxed text-pretty">
          {en ? "Pack: down jacket, thermal layers, gloves, hat, scarf, and shoes with non-slip soles, since pavements are often icy. Indoor heating is strong, so wear layers you can take off. " : "帶：羽絨外套、發熱衣、手套、帽子、圍巾，鞋底要防滑（路面常結冰）；室內暖氣很強，穿好脫的層次。"}
          <Link href={p("/tools/sapporo-weather")} className={link}>{en ? "Sapporo weather right now" : "札幌現在天氣"}</Link>
        </p>
        <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en ? "Other winter events around Sapporo (Otaru Snow Light Path, Lake Shikotsu Ice Festival) are not listed because I could not read official 2027 dates; check their official sites." : "札幌周邊的其他冬季活動（小樽雪あかりの路、支笏湖冰濤祭）我沒讀到官方的 2027 日期，所以這裡不寫日期，請看各自官網。"}
        </p>
      </section>

      <section aria-labelledby="snow-go" className="mt-12">
        <h2 id="snow-go" className={h2}>{en ? "Getting there from Taiwan" : "從台灣怎麼去"}</h2>
        <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en ? "You land at New Chitose Airport (CTS). Over the holiday seats are tight, so book flights early." : "降落新千歲機場（CTS）。春節連假機位吃緊，機票要先訂。"}
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={p(l.href)} className={tile}>{en ? l.en : l.zh}</Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

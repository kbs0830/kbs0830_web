import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import SortableTable from "@/shared/ui/SortableTable";
import type { SortOption } from "@/shared/ui/SortControl";
import BarList from "@/shared/ui/BarList";
import CollapsePanel from "@/shared/ui/CollapsePanel";
import Phrase from "@/shared/ui/Phrase";
import { JapanMonthlyChart, RecoveryIndexChart } from "@/features/air-travel-stats/components/AviationCharts";
import { Tiles } from "@/shared/ui/StatCharts";
import { nf } from "@/shared/format";
import { AIRPORT_NAME_EN, data, indexSeries, intlPax, peak, sumMonths, ymLabel, ymLabelEn } from "@/features/air-travel-stats/lib/aviation-stats";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。2026-11-30：台日航空旅客統計。兩份官方統計並排：民航局各機場營運量（台灣機場旅客）＋日本政府観光局 JNTO（訪日台灣旅客）。
// 資料在 src/features/air-travel-stats/data/aviation-stats.json，由 scripts/build-aviation-stats.py 每月重跑一次（民航局只給最新月份，所以月資料會越累積越長）。
// 頁面是純靜態：沒有 client JS、沒有請求時才打的外部 API。
const h2 = "mt-12 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const th = "py-2 pr-3 font-normal text-[11px] text-(--muted) font-mono tracking-wide text-left";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

/** 人次 → "663 萬"（四捨五入到萬） */
const wan = (v: number) => `${nf.format(Math.round(v / 10000))} 萬`;
const pct = (v: number, digits = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)}%`;


// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：年表預設由舊到新，機場表預設合計由大到小
type YearSort = "year" | "airports" | "japan";
type AirportSort = "total" | "intl" | "domestic";
const yearOptions = (en: boolean): SortOption<YearSort>[] => [
  { key: "year", label: en ? "Year" : "年份", asc: en ? "Oldest first" : "舊 → 新", desc: en ? "Newest first" : "新 → 舊" },
  { key: "airports", label: en ? "Airport passengers" : "機場旅客", asc: en ? "Low → high" : "少 → 多", desc: en ? "High → low" : "多 → 少" },
  { key: "japan", label: en ? "Visitors to Japan" : "訪日人次", asc: en ? "Low → high" : "少 → 多", desc: en ? "High → low" : "多 → 少" },
];
const airportOptions = (en: boolean): SortOption<AirportSort>[] => [
  { key: "total", label: en ? "Total" : "合計", asc: en ? "Low → high" : "少 → 多", desc: en ? "High → low" : "多 → 少" },
  { key: "intl", label: en ? "Intl + cross-strait" : "國際＋兩岸", asc: en ? "Low → high" : "少 → 多", desc: en ? "High → low" : "多 → 少" },
  { key: "domestic", label: en ? "Domestic" : "國內", asc: en ? "Low → high" : "少 → 多", desc: en ? "High → low" : "多 → 少" },
];

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** 人次 → "6.63 million" / "850K"（英文版） */
const mil = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(2)} million` : `${nf.format(Math.round(v / 1000))}K`);

export default function AirTravelStatsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  // 日本資料的最新一個月（JNTO 每月中旬才更新上個月）
  const through = data.jnto.through;
  const tYear = Number(through.slice(0, 4));
  const tMonth = Number(through.slice(5));
  const ytd = sumMonths(data.japan.taiwan, tYear, tMonth) ?? 0;
  const ytdPrev = sumMonths(data.japan.taiwan, tYear - 1, tMonth) ?? 0;
  const ytdYoy = ytdPrev ? (ytd / ytdPrev - 1) * 100 : 0;
  const prevFull = sumMonths(data.japan.taiwan, tYear - 1) ?? 0;
  const best = peak(data.japan.taiwan);

  const idx = indexSeries(2016);
  const lastFull = idx.at(-1)!; // 最後一個完整年度（民航局年資料只收整年）
  const full = data.taiwanAnnual[String(lastFull.year)];
  const jpFull = sumMonths(data.japan.taiwan, lastFull.year) ?? 0;

  const period = data.caa.period;
  const firstMonth = Object.keys(data.taiwanMonthly)[0] ?? period;
  const airports = data.airports[period] ?? [];
  const khh = airports.find((a) => a.name.includes("高雄"));
  const topAirports = airports.toSorted((a, b) => b.total - a.total).slice(0, 5);
  const restTotal = airports.reduce((s, a) => s + a.total, 0) - topAirports.reduce((s, a) => s + a.total, 0);

  if (en) {
    return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · Air Travel Stats"
      title="Taiwan–Japan Air Travel Stats"
      intro="How many Taiwanese travel to Japan, and how many international passengers pass through Taiwan's airports, and where has each recovered to since the pandemic? Two official data sets side by side. Data only, no forecasts."
    >
      <ToolJsonLd href="/tools/air-travel-stats" locale={locale} />
      <DatasetJsonLd tool="air-travel-stats" locale={locale} />

      <Tiles
        locale={locale}
        idPrefix="air"
        items={[
          [mil(ytd), `Taiwanese visitors to Japan, Jan–${MONTH_ABBR[tMonth - 1]} ${tYear}`, <>{pct(ytdYoy)} vs the same period of {tYear - 1} ({mil(ytdPrev)}). Japan National Tourism Organization (JNTO) figures: Taiwanese nationals entering Japan.</>],
          [mil(best.value), `Most Taiwanese visitors to Japan in a month (${ymLabelEn(best.ym)})`, <>The highest single month since the series began in 2003.</>],
          [`${Math.round(lastFull.taiwan ?? 0)}%`, `${lastFull.year} airport passengers vs 2019`, <>International and cross-strait passengers at Taiwan&apos;s airports: {mil(intlPax(full))} in {lastFull.year}, {Math.round(lastFull.taiwan ?? 0)}% of 2019.</>],
          [khh ? mil(khh.intl + khh.cross) : "—", `Kaohsiung Airport, ${ymLabelEn(period)}`, <>International and cross-strait passengers (arrivals, departures and transit all count).</>],
        ]}
      />

      <h2 className={`${h2} mt-0`}>Taiwanese visitors to Japan, by month</h2>
      <JapanMonthlyChart locale={locale} />
      <p className="mt-4 text-sm text-(--text) font-light leading-relaxed">
        {tYear} already has {mil(ytd)} visits for January to {MONTH_FULL[tMonth - 1]},{" "}
        {prevFull > ytd
          ? `just ${mil(prevFull - ytd)} short of all of ${tYear - 1} (${mil(prevFull)}), with ${12 - tMonth} month${12 - tMonth === 1 ? "" : "s"} still to be counted.`
          : `already above all of ${tYear - 1} (${mil(prevFull)}).`}{" "}
        The busiest single month was {ymLabelEn(best.ym)}, with {nf.format(best.value)} visitors.
      </p>

      <h2 className={h2}>How far each has recovered</h2>
      <RecoveryIndexChart locale={locale} />
      <p className="mt-4 text-sm text-(--text) font-light leading-relaxed">
        In {lastFull.year}, international and cross-strait passengers at Taiwan&apos;s airports were {Math.round(lastFull.taiwan ?? 0)}% of 2019 ({mil(intlPax(full))}), and Taiwanese visitors to Japan were {Math.round(lastFull.japan ?? 0)}% of 2019 ({mil(jpFull)}).
        This data can show the gap between the two lines but not explain it: the airport figures include foreign travelers and transit passengers, so &quot;Taiwanese going to other countries&quot; can&apos;t be separated out (see the notes below).
      </p>

      <h2 className={h2}>Year by year</h2>
      <BarList
        label={"Passengers by year"}
        rows={idx.map((p) => {
          const a = data.taiwanAnnual[String(p.year)];
          const jp = sumMonths(data.japan.taiwan, p.year) ?? 0;
          return {
            key: String(p.year),
            label: String(p.year),
            bars: [
              ...(a ? [{ name: "Airport passengers", value: intlPax(a), text: mil(intlPax(a)), tone: "accent" as const }] : []),
              { name: "To Japan", value: jp, text: mil(jp), tone: "muted" as const },
            ],
          };
        })}
      />
      <CollapsePanel className="mt-6" title="Table with all columns" hint="Sortable; includes the 2019 = 100 index">
      <SortableTable
        id="sortyear"
        locale={locale}
        regionLabel="Year-by-year table, scrolls horizontally"
        options={yearOptions(true)}
        defaultSort={{ key: "year", dir: "asc" }}
        head={
          <tr className="border-b border-(--border)">
          <th className={th}>Year</th>
          <th className={`${th} text-right`}>Airports</th>
          <th className={`${th} text-right`}>To Japan</th>
          <th className={`${th} text-right hidden sm:table-cell`}>Airport index</th>
          <th className={`${th} text-right hidden sm:table-cell`}>Japan index</th>
            </tr>
        }
        rows={idx.map((p) => {
          const a = data.taiwanAnnual[String(p.year)];
          return {
            id: String(p.year),
            values: { year: p.year, airports: a ? intlPax(a) : null, japan: sumMonths(data.japan.taiwan, p.year) ?? 0 },
            cells: (
              <>
                <td className="py-2 pr-3 text-(--text)">{p.year}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{a ? nf.format(intlPax(a)) : "—"}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(sumMonths(data.japan.taiwan, p.year) ?? 0)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.taiwan === null ? "—" : p.taiwan.toFixed(0)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.japan === null ? "—" : p.japan.toFixed(0)}</td>
              </>
            ),
          };
        })}
      />
      </CollapsePanel>
      <p className="mt-2 text-[11px] text-(--muted) font-mono">Unit: passenger trips. Airports = international + cross-strait passengers (CAA); To Japan = Taiwanese nationals entering Japan (JNTO); index with 2019 = 100.</p>

      <h2 className={h2}>Airports, {ymLabelEn(period)}</h2>
      <BarList
        label={"Top 5 airports"}
        rows={topAirports.map((a) => ({
          key: a.name,
          label: (AIRPORT_NAME_EN[a.name] ?? "Other airport"),
          bars: [
            { name: "Intl + cross-strait", value: a.intl + a.cross, text: mil(a.intl + a.cross), tone: "accent" as const },
            { name: "Domestic", value: a.domestic, text: mil(a.domestic), tone: "muted" as const },
          ],
        }))}
      />
      <CollapsePanel className="mt-6" title="Table with all columns" hint="Sortable; includes the total and the other airports">
      <SortableTable
        id="sortairport"
        locale={locale}
        regionLabel="Passengers by airport, scrolls horizontally"
        options={airportOptions(true)}
        defaultSort={{ key: "total", dir: "desc" }}
        head={
          <tr className="border-b border-(--border)">
          <th className={th}>Airport</th>
          <th className={`${th} text-right`}>Intl + cross-strait</th>
          <th className={`${th} text-right`}>Domestic</th>
          <th className={`${th} text-right`}>Total</th>
            </tr>
        }
        rows={topAirports.map((a) => ({
          id: a.name,
          values: { total: a.total, intl: a.intl + a.cross, domestic: a.domestic },
          cells: (
            <>
              <td className="py-2 pr-3 text-(--text) font-sans text-balance">{AIRPORT_NAME_EN[a.name] ?? "Other airport"}</td>
              <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.intl + a.cross)}</td>
              <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(a.domestic)}</td>
              <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.total)}</td>
            </>
          ),
        }))}
          foot={
            restTotal > 0 ? (
              <tr>
                <td className="py-2 pr-3 text-(--muted) font-sans">Other {airports.length - topAirports.length} airports</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(restTotal)}</td>
              </tr>
            ) : undefined
          }
      />
      </CollapsePanel>
      <p className="mt-3 text-sm text-(--muted) font-light leading-relaxed">
        The total includes transit passengers, so it doesn&apos;t always equal the first two columns added together. For today&apos;s flights at Kaohsiung and Fukuoka, see{" "}
        <Link href="/airports" className={link}>
          airport flight activity
        </Link>{" "}
        (in Chinese).
      </p>

      <h2 className={h2}>Before you read the numbers</h2>
      <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
        <li>
          <b className="font-medium text-(--text)">The two sources count differently, so compare trends, never divide one by the other.</b> The CAA&apos;s passenger count counts arrivals, departures and transit separately (a round trip is 2 passenger trips) and includes foreign travelers; JNTO counts only people entering Japan, by passport nationality, one trip each, by air and sea.
        </li>
        <li>The CAA&apos;s &quot;international routes&quot; include Hong Kong and Macau, with &quot;cross-strait routes&quot; listed separately; the charts and tables add the two.</li>
        <li>JNTO&apos;s monthly figures are estimates and may be revised later; the latest month is {ymLabelEn(through)}, and the previous month is updated in the middle of each month.</li>
        <li>
          The CAA&apos;s open data only has the latest month per airport, so monthly data has been accumulating since {ymLabelEn(firstMonth)}; yearly data covers full years from 2016 (the current year&apos;s running total isn&apos;t a full year and isn&apos;t used for comparison).
        </li>
        <li>This page can&apos;t show &quot;why&quot;: policy, exchange rates, flight counts and foreign visitors all affect the numbers, and it makes no causal claims.</li>
      </ul>

      <ToolFaq href="/tools/air-travel-stats" locale={locale} />
      <ToolNote href="/tools/air-travel-stats" locale={locale}>
        <p>
          Taiwan airport data: Civil Aeronautics Administration (CAA), Ministry of Transportation and Communications, &quot;Airport operations by international, cross-strait and domestic routes&quot; (Taiwan Open Data Platform dataset 33238, current version {data.caa.period.slice(0, 4)}-{data.caa.period.slice(5)}). Compiled, summed and converted to an index.
        </p>
        <p>
          Attribution: Civil Aeronautics Administration, Ministry of Transportation and Communications, airport operations statistics. This open data is released under the Open Government Data License, and users may use it provided they comply with the terms of that license:{" "}
          <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">https://data.gov.tw/license</a>
          . This page does not imply endorsement, approval or recommendation by the CAA.
        </p>
        <p>
          Japan data: Japan National Tourism Organization (JNTO), &quot;Visitor Arrivals&quot; by month and nationality (source: JNTO,{" "}
          <a href="https://www.jnto.go.jp/statistics/data/visitors-statistics/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">statistics page</a>
          ). Taiwan, total and a few other rows were extracted and cumulative totals and indexes computed; this page does not imply endorsement by JNTO.
        </p>
        <p>A personal hobby project. The data is compiled monthly by scripts/build-aviation-stats.py (Python) in the repo; the charts are plain SVG with no charting library.</p>
      </ToolNote>
    </PageShell>
    );
  }
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Air Travel Stats"
      title={<>台日航空旅客統計</>}
      intro="台灣人去日本的人數，跟台灣機場整體的國際線旅客，疫情後各自回到哪裡？兩份官方統計並排看。只呈現資料，不預測。"
    >
      <ToolJsonLd href="/tools/air-travel-stats" />
      <DatasetJsonLd tool="air-travel-stats" />

      <Tiles
        idPrefix="air"
        items={[
          [wan(ytd), `${tYear} 年 1–${tMonth} 月訪日台灣旅客`, <>比 {tYear - 1} 年同期（{wan(ytdPrev)}）{pct(ytdYoy)}。日本政府観光局（JNTO）統計，台灣國籍、入境日本的人次。</>],
          [wan(best.value), `訪日台灣單月最高（${ymLabel(best.ym)}）`, <>2003 年開始統計以來的最高單月。</>],
          [`${Math.round(lastFull.taiwan ?? 0)}%`, `${lastFull.year} 年機場旅客 vs 2019`, <>台灣各機場國際＋兩岸航線旅客：{lastFull.year} 年 {wan(intlPax(full))}，2019 年的 {Math.round(lastFull.taiwan ?? 0)}%。</>],
          [khh ? wan(khh.intl + khh.cross) : "—", `高雄機場 ${ymLabel(period)}`, <>國際＋兩岸航線旅客（進出境與過境都算）。</>],
        ]}
      />

      <h2 className={`${h2} mt-0`}>每個月有多少台灣人去日本 · Monthly</h2>
      <JapanMonthlyChart />
      <p className="mt-4 text-sm text-(--text) font-light leading-relaxed">
        {tYear} 年 1–{tMonth} 月已經有 {wan(ytd)}人次，
        {prevFull > ytd
          ? `離 ${tYear - 1} 年全年的 ${wan(prevFull)}只差 ${wan(prevFull - ytd)}，而且還有 ${12 - tMonth} 個月沒計入。`
          : `已經超過 ${tYear - 1} 年全年的 ${wan(prevFull)}。`}
        單月最高是 {ymLabel(best.ym)}的 {nf.format(best.value)} 人。
      </p>

      <h2 className={h2}>各自回到疫情前的多少 · Recovery</h2>
      <RecoveryIndexChart />
      <p className="mt-4 text-sm text-(--text) font-light leading-relaxed">
        {lastFull.year} 年，台灣各機場的國際＋兩岸旅客是 2019 年的 {Math.round(lastFull.taiwan ?? 0)}%（{wan(intlPax(full))}），訪日台灣旅客是 2019 年的{" "}
        {Math.round(lastFull.japan ?? 0)}%（{wan(jpFull)}）。兩條線的差距這份資料只能看到、解釋不了：機場數字包含外國旅客與過境，無法拆出「台灣人去其他國家」的部分（見下方說明）。
      </p>

      <h2 className={h2}>逐年數字 · By year</h2>
      <BarList
        label={"逐年旅客數長條圖"}
        rows={idx.map((p) => {
          const a = data.taiwanAnnual[String(p.year)];
          const jp = sumMonths(data.japan.taiwan, p.year) ?? 0;
          return {
            key: String(p.year),
            label: String(p.year),
            bars: [
              ...(a ? [{ name: "機場旅客", value: intlPax(a), text: wan(intlPax(a)), tone: "accent" as const }] : []),
              { name: "訪日台灣", value: jp, text: wan(jp), tone: "muted" as const },
            ],
          };
        })}
      />
      <CollapsePanel className="mt-6" title="看完整表格" hint="可排序，含以 2019 為 100 的指數">
      <SortableTable
        id="sortyear"
        locale={locale}
        regionLabel="逐年數字表格，可左右捲動"
        options={yearOptions(false)}
        defaultSort={{ key: "year", dir: "asc" }}
        head={
          <tr className="border-b border-(--border)">
          <th className={th}>年</th>
          <th className={`${th} text-right`}>機場</th>
          <th className={`${th} text-right`}>訪日台灣</th>
          <th className={`${th} text-right hidden sm:table-cell`}>機場指數</th>
          <th className={`${th} text-right hidden sm:table-cell`}>訪日指數</th>
            </tr>
        }
        rows={idx.map((p) => {
          const a = data.taiwanAnnual[String(p.year)];
          return {
            id: String(p.year),
            values: { year: p.year, airports: a ? intlPax(a) : null, japan: sumMonths(data.japan.taiwan, p.year) ?? 0 },
            cells: (
              <>
                <td className="py-2 pr-3 text-(--text)">{p.year}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{a ? nf.format(intlPax(a)) : "—"}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(sumMonths(data.japan.taiwan, p.year) ?? 0)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.taiwan === null ? "—" : p.taiwan.toFixed(0)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.japan === null ? "—" : p.japan.toFixed(0)}</td>
              </>
            ),
          };
        })}
      />
      </CollapsePanel>
      <p className="mt-2 text-[11px] text-(--muted) font-mono">單位：人次。機場＝國際＋兩岸航線旅客（民航局）；訪日＝台灣國籍入境日本（JNTO）；指數以 2019 年為 100。</p>

      <h2 className={h2}>
        {ymLabel(period)}各機場 · Airports
      </h2>
      <BarList
        label={"前 5 名機場"}
        rows={topAirports.map((a) => ({
          key: a.name,
          label: <Phrase>{a.name}</Phrase>,
          bars: [
            { name: "國際＋兩岸", value: a.intl + a.cross, text: wan(a.intl + a.cross), tone: "accent" as const },
            { name: "國內", value: a.domestic, text: wan(a.domestic), tone: "muted" as const },
          ],
        }))}
      />
      <CollapsePanel className="mt-6" title="看完整表格" hint="可排序，含合計與其他機場">
      <SortableTable
        id="sortairport"
        locale={locale}
        regionLabel="各機場旅客數表格，可左右捲動"
        options={airportOptions(false)}
        defaultSort={{ key: "total", dir: "desc" }}
        head={
          <tr className="border-b border-(--border)">
          <th className={th}>機場</th>
          <th className={`${th} text-right`}>國際＋兩岸</th>
          <th className={`${th} text-right`}>國內</th>
          <th className={`${th} text-right`}>合計</th>
            </tr>
        }
        rows={topAirports.map((a) => ({
          id: a.name,
          values: { total: a.total, intl: a.intl + a.cross, domestic: a.domestic },
          cells: (
            <>
              <td className="py-2 pr-3 text-(--text) font-sans text-balance"><Phrase>{a.name}</Phrase></td>
              <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.intl + a.cross)}</td>
              <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(a.domestic)}</td>
              <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.total)}</td>
            </>
          ),
        }))}
          foot={
            restTotal > 0 ? (
              <tr>
                <td className="py-2 pr-3 text-(--muted) font-sans">其他 {airports.length - topAirports.length} 座機場</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(restTotal)}</td>
              </tr>
            ) : undefined
          }
      />
      </CollapsePanel>
      <p className="mt-3 text-sm text-(--muted) font-light leading-relaxed">
        合計欄含過境旅客，所以不一定等於前兩欄相加。想看今天高雄、福岡的班機動態，到{" "}
        <Link href="/airports" className={link}>
          機場航班動態
        </Link>
        。
      </p>

      <h2 className={h2}>讀數字前要知道 · Notes</h2>
      <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
        <li>
          <b className="font-medium text-(--text)">兩邊口徑不同，所以只比走勢、不相除。</b>民航局的「旅客人次」進出境、過境各算一次（一趟來回算 2 人次），外國旅客也算；JNTO 只算「入境日本」的人，按護照國籍分，一趟算 1 人次，空路、海路都含。
        </li>
        <li>民航局的「國際航線」含港澳，「兩岸航線」另列；圖表與表格用兩者相加。</li>
        <li>JNTO 的月別數字是推計值，之後可能修正；最新月份是{ymLabel(through)}，每月中旬才更新上個月。</li>
        <li>
          民航局的開放資料只有「最新一個月」的各機場資料，所以月資料從{ymLabel(firstMonth)}開始累積；年資料則有 2016 年起的整年數字（今年的累計不是整年，沒放進比較）。
        </li>
        <li>這裡看不出「為什麼」：政策、匯率、航班數、外國旅客都會影響數字，本頁不做因果推論。</li>
      </ul>

      <ToolFaq href="/tools/air-travel-stats" />
      <ToolNote href="/tools/air-travel-stats" locale={locale}>
        <p>
          台灣機場資料：交通部民用航空局「民航運輸各機場營運量－按國際、兩岸及國內航線分」（政府資料開放平臺資料集 33238，目前版本 {data.caa.period.slice(0, 4)} 年 {Number(data.caa.period.slice(5))} 月）。已整理、加總並換算成指數。
        </p>
        <p>
          顯名聲明：交通部民用航空局，民航運輸各機場營運量。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：
          <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">https://data.gov.tw/license</a>
          。本頁不構成民用航空局的推薦、同意或核准。
        </p>
        <p>
          日本資料：日本政府観光局（JNTO）「訪日外客統計」月別・国籍別（出典：日本政府観光局（JNTO），
          <a href="https://www.jnto.go.jp/statistics/data/visitors-statistics/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">統計頁</a>
          ）。已擷取台灣、總數等幾列並計算累計與指數，本頁不構成 JNTO 的推薦或背書。
        </p>
        <p>個人興趣專案。資料每月整理一次，整理腳本是專案裡的 scripts/build-aviation-stats.py（Python）；圖表是純 SVG，沒有載入圖表函式庫。</p>
      </ToolNote>
    </PageShell>
  );
}

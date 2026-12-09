import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import AccidentExplorer, { type AccidentInitial } from "@/features/kaohsiung-accidents/components/AccidentExplorer";
import { WeekHourHeat, YearlyTable } from "@/features/kaohsiung-accidents/components/AccidentCharts";
import { nf } from "@/shared/format";
import { CAUSE_EN } from "@/features/kaohsiung-accidents/lib/labels-en";
import { argMax, changePct, coreBox, hourSeries, mergeBy, periodTotals, range, rank, sumAt, type AccidentData } from "@/features/kaohsiung-accidents/lib/model";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";
import raw from "../../../../public/accidents/kaohsiung.json";
import type { Route } from "next";

// 高雄交通事故地圖的頁面本體（2026-11-30 做在 (zh)/tools/kaohsiung-accidents/page.tsx，2026-12-02 搬出來中英共用，傳 locale）。
// 警政署 A1／A2 逐案資料（107～114 年）彙整成高雄市的熱點、時段、肇因（scripts/build-kaohsiung-accidents.py）。
// 頁面外殼、逐年統計、星期×時段、說明都是伺服器畫好的（資料在 build 時讀進來，不送到瀏覽器）；
// 年份／嚴重度篩選與熱點地圖是 AccidentExplorer（client，進頁面後才抓 /accidents/kaohsiung.json）。
// 只呈現統計：不做「誰的錯」「哪裡最危險」的結論（沒有車流量，只能說事故多）。

const d = raw as unknown as AccidentData;
const ny = d.years.length;
export const ACCIDENT_FIRST = d.years[0];
export const ACCIDENT_LAST = d.years[ny - 1];
const first = ACCIDENT_FIRST;
const last = ACCIDENT_LAST;

const h2 = "mt-14 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase";

/** 「2019 年起」的比較：2018 年全國 A1 就比 2019 年少約兩成，之後才持平，趨勢從 2019 年看起比較穩 */
const BASE = "2019";

// 探索器的預設狀態（全部年份、傷亡事故）在 build 時算好，跟 HTML 一起送出（2026-12-03 健檢包 F：LCP 不用等 540 KB 的 JSON）
const hoursAll = hourSeries(d, range(ny), "all");
const totAll = periodTotals(d, range(ny));
const INITIAL: AccidentInitial = {
  years: d.years,
  totals: totAll,
  top: d.hotspots.all?.[0] ? { name: d.hotspots.all[0].name, n: d.hotspots.all[0].n } : null,
  peak: { h: argMax(hoursAll), n: hoursAll[argMax(hoursAll)], pct: totAll.accidents ? (hoursAll[argMax(hoursAll)] / totAll.accidents) * 100 : 0 },
  geo: d.geo,
  core: coreBox(d),
};

export default function AccidentsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const all = range(ny);
  const L = [ny - 1];
  const t = periodTotals(d, L);
  const tAll = periodTotals(d, all);
  const hasBase = BASE in d.yearly;

  const a1Chg = hasBase ? changePct(d.yearly[BASE].a1, d.yearly[String(last)].a1) : null;
  const natChg = hasBase ? changePct(d.national[BASE].a1, d.national[String(last)].a1) : null;
  const a2Chg = hasBase ? changePct(d.yearly[BASE].a2, d.yearly[String(last)].a2) : null;
  const n18 = d.national[String(first)]?.a1;
  const n19 = d.national[BASE]?.a1;

  const peakA2 = argMax(hourSeries(d, all, "all"));
  const peakA1 = argMax(hourSeries(d, all, "a1"));
  const moto = (cls: "A1" | "A2") => {
    const tot = cls === "A1" ? tAll.a1 : tAll.a2;
    return tot ? (sumAt(d.involve[cls]["機車"] ?? [], all) / tot) * 100 : 0;
  };
  const a1Age = d.ages.A1.counts.map((c) => sumAt(c, all));
  const a1AgeTotal = a1Age.reduce((s, v) => s + v, 0);
  const senior = a1AgeTotal ? (a1Age[d.ages.A1.labels.findIndex((l) => l.startsWith("65"))] / a1AgeTotal) * 100 : 0;
  const causeA1 = rank(mergeBy(d.causes, "a1"), all, tAll.a1, 1)[0];
  const causeA2 = rank(mergeBy(d.causes, "all"), all, tAll.accidents, 1)[0];
  const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(0)}%`;
  const unusable = d.years.map((y) => 1 - d.geoUsable[String(y)]);
  const uMin = Math.round(Math.min(...unusable) * 100);
  const uMax = Math.round(Math.max(...unusable) * 100);
  // 英文版的肇因：對照表裡有就翻，沒有就原樣加 lang="zh-Hant"
  const cause = (label: string) => {
    const e = CAUSE_EN[label];
    return e ? e : <span lang="zh-Hant">{label}</span>;
  };

  return (
    <PageShell
      locale={locale}
      backHref={(en ? (toolPath("en", "/tools") as string) : "/tools") as Route}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Kaohsiung Traffic Accidents"
      title={en ? <>Kaohsiung Traffic Accident Map</> : <>高雄交通事故地圖</>}
      intro={
        en
          ? `Police case-by-case data, organized into crash hotspots, times of day and causes for Kaohsiung, ${first}–${last}. Statistics only: many crashes does not mean dangerous (there are no traffic volumes), and causes are the police's first assessment.`
          : `警政署的逐案資料，整理成高雄市 ${first}–${last} 年的事故熱點、時段與肇因。只呈現統計：事故多不等於危險（沒有車流量），肇因是警方初判。`
      }
    >
      <ToolJsonLd href="/tools/kaohsiung-accidents" locale={locale} />
      <DatasetJsonLd tool="kaohsiung-accidents" locale={locale} />

      <AccidentExplorer locale={locale} initial={INITIAL} />

      <div data-acc="">
      <h2 className={h2}>{en ? "Findings" : "看到什麼 · Findings"}</h2>
      {en ? (
        <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
          <li>
            In <b className="font-medium">{last}</b> Kaohsiung had {nf.format(t.a1)} fatal crashes (A1) with {nf.format(t.dead)} people dead at the scene or within 24 hours, and {nf.format(t.a2)} injury crashes (A2) with {nf.format(t.injured)} people injured: about {Math.round(t.injured / 365)} injured a day.
          </li>
          {hasBase && a1Chg !== null && natChg !== null && a2Chg !== null && (
            <li>
              From {BASE} to {last}, fatal crashes (A1) in Kaohsiung changed by {pct(a1Chg)} (Taiwan overall {pct(natChg)}) and injury crashes (A2) by {pct(a2Chg)}.
              {n18 && n19 ? ` A1 in ${first} was much lower than in ${BASE} (${nf.format(n18)} vs ${nf.format(n19)} nationwide). Because the whole country moved together, it looks like a change in statistics or recording, so I suggest reading the trend from ${BASE}.` : ""}
            </li>
          )}
          <li>
            Time of day: injury crashes peak at {peakA2}:00–{peakA2 + 1}:00 (the commute), fatal crashes at {peakA1}:00–{peakA1 + 1}:00; weekday mornings 7–9 and evenings 5–7 are the most concentrated (see the heat map below).
          </li>
          <li>
            Vehicles: in {first}–{last}, {moto("A1").toFixed(0)}% of fatal crashes involved a motorcycle, and {moto("A2").toFixed(0)}% of injury crashes. {senior.toFixed(0)}% of the first parties in fatal crashes were 65 or older.
          </li>
          {causeA1 && causeA2 && (
            <li>
              The main cause in the police&rsquo;s first assessment: for fatal crashes the most common is &ldquo;{cause(causeA1.label)}&rdquo; ({causeA1.pct.toFixed(0)}%), and for injury crashes &ldquo;{cause(causeA2.label)}&rdquo; ({causeA2.pct.toFixed(0)}%).
            </li>
          )}
        </ul>
      ) : (
        <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
          <li>
            <b className="font-medium">{last} 年</b>高雄有 {nf.format(t.a1)} 起死亡事故（A1）、{nf.format(t.dead)} 人當場或 24 小時內死亡；{nf.format(t.a2)} 起受傷事故（A2）、{nf.format(t.injured)} 人受傷，平均每天約 {Math.round(t.injured / 365)} 人受傷。
          </li>
          {hasBase && a1Chg !== null && natChg !== null && a2Chg !== null && (
            <li>
              從 {BASE} 年到 {last} 年，高雄的死亡事故（A1）{pct(a1Chg)}（全國 {pct(natChg)}），受傷事故（A2）{pct(a2Chg)}。
              {n18 && n19 ? ` ${first} 年的 A1 比 ${BASE} 年少很多（全國 ${nf.format(n18)} 起對 ${nf.format(n19)} 起），全國同時變動，像是統計或登錄方式有變，所以趨勢建議從 ${BASE} 年看起。` : ""}
            </li>
          )}
          <li>
            時段：受傷事故最多的是 {peakA2} 點到 {peakA2 + 1} 點（上班上學的尖峰），死亡事故最多的是 {peakA1} 點到 {peakA1 + 1} 點；平日的早上 7–9 點與傍晚 5–7 點最集中（見下面的熱度圖）。
          </li>
          <li>
            車種：{first}–{last} 年的死亡事故裡有 {moto("A1").toFixed(0)}% 涉入機車，受傷事故有 {moto("A2").toFixed(0)}%。死亡事故的第 1 當事者有 {senior.toFixed(0)}% 是 65 歲以上。
          </li>
          {causeA1 && causeA2 && (
            <li>
              警方初判的主要肇因，死亡事故最多的是「{causeA1.label}」（{causeA1.pct.toFixed(0)}%），受傷事故最多的是「{causeA2.label}」（{causeA2.pct.toFixed(0)}%）。
            </li>
          )}
        </ul>
      )}

      <h2 className={h2}>{en ? "By year" : "逐年數字 · By year"}</h2>
      <YearlyTable d={d} locale={locale} />
      <p className="mt-2 text-xs text-(--muted) font-mono">
        {en
          ? "A1 = died at the scene or within 24 hours; A2 = injured, or died after more than 24 hours. Taiwan-wide A1 is shown alongside for comparison (A2 is too large, so there is no national A2 here)."
          : "A1＝當場或 24 小時內死亡；A2＝受傷或超過 24 小時才死亡。全國 A1 放在旁邊對照（A2 太大，這頁不做全國）。"}
      </p>

      <h2 className={h2}>{en ? "When in the week" : "一週裡的哪個時段 · Week × hour"}</h2>
      <WeekHourHeat d={d} locale={locale} />

      <h2 className={h2}>{en ? "Before you read the numbers" : "讀數字前要知道 · Notes"}</h2>
      {en ? (
        <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
          <li>
            <b className="font-medium text-(--text)">Many crashes does not mean dangerous.</b> The hotspot ranking is a crash count, not divided by traffic volume or by how many people pass through a junction; places with more cars and more junctions naturally have more crashes. This page draws no &ldquo;most dangerous junction&rdquo; conclusion.
          </li>
          <li>
            <b className="font-medium text-(--text)">A1 only counts deaths within 24 hours.</b> Deaths after 24 hours fall under A2, so the official 30-day death statistics are higher than the death count here.
          </li>
          <li>
            <b className="font-medium text-(--text)">Not every coordinate is usable.</b> Some raw coordinates are default values (for example, one point matching thousands of different junctions, or a whole district&rsquo;s crashes placed at its center) or are not in Kaohsiung at all (at sea, in Taipei). This page leaves those crashes off the map and the hotspot ranking but still counts them in the totals, times and causes; that is roughly {uMin}–{uMax}% in each year. The test is whether one grid cell in one year suddenly collects many unrelated road names (for example a 200 m cell mixing roads from all over Lingya District); it is a heuristic, so it may exclude a few too many or miss a few. Coordinates are where the police recorded the crash, cells are about 200 m, and the district boundaries are a simplified 2010 version, so a point can be slightly off.
          </li>
          <li>The cause is the preliminary assessment of the police who handled the crash, which is not a final finding of fault; the &ldquo;first party&rdquo; is the party registered as number 1, usually the one with greater responsibility but not necessarily the one at fault.</li>
          <li>The data comes from police reports and registration: changes in how crashes are registered, or in reporting habits, make year-to-year rises and falls not entirely real (see the 2018 example above).</li>
          <li>This page only uses aggregated statistics; there is no date or personal information for any individual crash.</li>
        </ul>
      ) : (
        <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
          <li>
            <b className="font-medium text-(--text)">件數多≠危險。</b>熱點排行是事故件數，沒有除以車流量或路口通行人次；車多、路口多的地方件數自然多。頁面不做「最危險路口」的結論。
          </li>
          <li>
            <b className="font-medium text-(--text)">A1 只算 24 小時內死亡。</b>事故後 24 小時以上才過世的算在 A2，官方的「30 日死亡」統計會比這裡的死亡人數多。
          </li>
          <li>
            <b className="font-medium text-(--text)">座標不是每筆都能用。</b>原始資料有座標填成預設值（例如同一個點對到上千種路口，或把整個行政區的事故放在區中心）、或根本不在高雄的（海上、台北）。這頁把這類事故排除在地圖與熱點之外，但仍算進件數、時段與肇因，各年約 {uMin}–{uMax}%。判斷方式是同一格同一年冒出一大堆互不相干的路名（例如一個 200 公尺的格子裡混了苓雅區各處的路），是啟發式的，可能多排除一些、也可能漏掉一些。座標是警方登記的位置，格子約 200 公尺，行政區邊界是簡化過的 2010 年版，點可能略偏。
          </li>
          <li>肇因是處理事故的警方「初步研判」，不等於最後的責任認定；「第 1 當事者」是登記的順位 1，通常是責任較重的一方，但不一定是肇事者。</li>
          <li>資料來自警方通報與登錄：登錄方式改變、通報習慣不同，都會讓年度之間的升降不完全是實際狀況（見上面 2018 年的例子）。</li>
          <li>這頁只用彙整後的統計，沒有任何一起事故的日期、當事者個資。</li>
        </ul>
      )}

      </div>

      <ToolFaq href="/tools/kaohsiung-accidents" locale={locale} />
      <ToolNote href="/tools/kaohsiung-accidents" locale={locale}>
        {en ? (
          <>
            <p>
              Data: the National Police Agency&rsquo;s &ldquo;Road traffic accidents causing death or injury, {first}–{last}&rdquo; (Taiwan&rsquo;s Government Open Data Platform; A1 and A2 case-level detail, one dataset per year; the {last} dataset is 177136). Each row is one person involved, and rows were merged into crashes before counting.
            </p>
            <p>
              Attribution: National Police Agency, road traffic accidents causing death or injury. This open data is released under the Open Government Data License, and users may use it provided they comply with its terms. Open Government Data License:{" "}
              <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
                https://data.gov.tw/license
              </a>
              . This page does not imply endorsement, approval or recommendation by the National Police Agency.
            </p>
            <p>
              Base map: district boundaries come from{" "}
              <a href="https://github.com/g0v/twgeojson" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
                g0v/twgeojson
              </a>{" "}
              (CC0 1.0; the original data is from Taiwan&rsquo;s Ministry of the Interior), simplified.
            </p>
            <p>A personal side project. The processing script is scripts/build-kaohsiung-accidents.py in the repository (Python): it reads about 4.3 GB of CSV across 8 years and writes a summary file of about 550 KB. The map is plain SVG with no map library.</p>
          </>
        ) : (
          <>
            <p>
              資料：警政署「{first}–{last} 年傷亡道路交通事故資料」（政府資料開放平臺，A1、A2 類逐案細部資料，逐年一個資料集；{last} 年版為資料集 177136）。每一列是一位當事者，已先合併成事故再統計。
            </p>
            <p>
              顯名聲明：警政署，傷亡道路交通事故資料。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：
              <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">https://data.gov.tw/license</a>
              。本頁不構成警政署的推薦、同意或核准。
            </p>
            <p>
              底圖：行政區界線取自
              <a href="https://github.com/g0v/twgeojson" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">g0v/twgeojson</a>
              （CC0 1.0，原始資料為內政部的行政區界線），已簡化。
            </p>
            <p>個人興趣專案。整理腳本是專案裡的 scripts/build-kaohsiung-accidents.py（Python），讀完 8 年約 4.3 GB 的 CSV 後輸出一份約 550 KB 的彙整檔；地圖是純 SVG，沒有載入地圖函式庫。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}

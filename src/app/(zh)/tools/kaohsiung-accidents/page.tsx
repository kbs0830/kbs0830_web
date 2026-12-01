import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import AccidentExplorer from "@/components/tools/AccidentExplorer";
import { WeekHourHeat, YearlyTable } from "@/components/tools/AccidentCharts";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import { nf } from "@/lib/format";
import { argMax, changePct, hourSeries, mergeBy, periodTotals, range, rank, sumAt, type AccidentData } from "@/lib/accidents/model";
import raw from "../../../../../public/accidents/kaohsiung.json";

// 2026-11-30：高雄交通事故地圖。警政署 A1／A2 逐案資料（107～114 年）彙整成高雄市的熱點、時段、肇因（scripts/build-kaohsiung-accidents.py）。
// 頁面外殼、逐年統計、星期×時段、說明都是伺服器畫好的（資料在 build 時讀進來，不送到瀏覽器）；
// 年份／嚴重度篩選與熱點地圖是 AccidentExplorer（client，進頁面後才抓 /accidents/kaohsiung.json）。
// 只呈現統計：不做「誰的錯」「哪裡最危險」的結論（沒有車流量，只能說事故多）。

const d = raw as unknown as AccidentData;
const ny = d.years.length;
const first = d.years[0];
const last = d.years[ny - 1];

export const metadata: Metadata = withShare({
  title: `高雄交通事故地圖：A1・A2 事故熱點、時段、肇因統計（${first}–${last}） · Kaohsiung Traffic Accidents — ${OWNER_NAME}`,
  description: `高雄市 ${first}–${last} 年的交通事故：死亡（A1）與受傷（A2）事故的熱點地圖與排行、一天與一週的時段、警方初判肇因、涉入車種。資料是警政署的逐案開放資料，已排除座標填錯的事故。`,
  alternates: { canonical: "/tools/kaohsiung-accidents" },
});

const h2 = "mt-14 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

/** 「2019 年起」的比較：2018 年全國 A1 就比 2019 年少約兩成，之後才持平，趨勢從 2019 年看起比較穩 */
const BASE = "2019";

export default function Page() {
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

  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Kaohsiung Traffic Accidents"
      title={<>高雄交通事故地圖</>}
      intro={`警政署的逐案資料，整理成高雄市 ${first}–${last} 年的事故熱點、時段與肇因。只呈現統計：事故多不等於危險（沒有車流量），肇因是警方初判。`}
    >
      <ToolJsonLd href="/tools/kaohsiung-accidents" />

      <AccidentExplorer />

      <h2 className={h2}>看到什麼 · Findings</h2>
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

      <h2 className={h2}>逐年數字 · By year</h2>
      <YearlyTable d={d} />
      <p className="mt-2 text-[11px] text-(--muted) font-mono">A1＝當場或 24 小時內死亡；A2＝受傷或超過 24 小時才死亡。全國 A1 放在旁邊對照（A2 太大，這頁不做全國）。</p>

      <h2 className={h2}>一週裡的哪個時段 · Week × hour</h2>
      <WeekHourHeat d={d} />

      <h2 className={h2}>讀數字前要知道 · Notes</h2>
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

      <ToolNote href="/tools/kaohsiung-accidents">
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
      </ToolNote>
    </PageShell>
  );
}

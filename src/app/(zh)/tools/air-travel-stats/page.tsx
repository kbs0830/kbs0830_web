import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import Phrase from "@/components/ui/Phrase";
import { JapanMonthlyChart, RecoveryIndexChart } from "@/components/tools/AviationCharts";
import { Tiles } from "@/components/ui/StatCharts";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import { nf } from "@/lib/format";
import { data, indexSeries, intlPax, peak, sumMonths, ymLabel } from "@/lib/travel/aviation-stats";

// 2026-11-30：台日航空旅客統計。兩份官方統計並排：民航局各機場營運量（台灣機場旅客）＋日本政府観光局 JNTO（訪日台灣旅客）。
// 資料在 src/lib/travel/aviation-stats.json，由 scripts/build-aviation-stats.py 每月重跑一次（民航局只給最新月份，所以月資料會越累積越長）。
// 頁面是純靜態：沒有 client JS、沒有請求時才打的外部 API。

export const metadata: Metadata = withShare({
  title: `台日航空旅客統計：訪日台灣旅客、台灣機場國際線旅客的疫後復甦 · Air Travel Stats — ${OWNER_NAME}`,
  description: `台灣人去日本有多瘋？用民航局與日本政府観光局（JNTO）的官方統計，看 2016 年起台灣各機場的國際線旅客，和 2003 年起每月的訪日台灣旅客，疫情後各自回到哪裡。資料更新到 ${data.jnto.through.slice(0, 4)} 年 ${Number(data.jnto.through.slice(5))} 月。`,
  alternates: { canonical: "/tools/air-travel-stats" },
});

const h2 = "mt-12 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const th = "py-2 pr-3 font-normal text-[11px] text-(--muted) font-mono tracking-wide text-left";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

/** 人次 → "663 萬"（四捨五入到萬） */
const wan = (v: number) => `${nf.format(Math.round(v / 10000))} 萬`;
const pct = (v: number, digits = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)}%`;

export default function Page() {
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

  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Air Travel Stats"
      title={<>台日航空旅客統計</>}
      intro="台灣人去日本的人數，跟台灣機場整體的國際線旅客，疫情後各自回到哪裡？兩份官方統計並排看。只呈現資料，不預測。"
    >
      <ToolJsonLd href="/tools/air-travel-stats" />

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
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="逐年數字表格，可左右捲動">
        <table className="w-full text-sm font-light">
          <thead>
            <tr className="border-b border-(--border)">
              <th className={th}>年</th>
              <th className={`${th} text-right`}>機場</th>
              <th className={`${th} text-right`}>訪日台灣</th>
              <th className={`${th} text-right hidden sm:table-cell`}>機場指數</th>
              <th className={`${th} text-right hidden sm:table-cell`}>訪日指數</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border) font-mono">
            {idx.map((p) => {
              const a = data.taiwanAnnual[String(p.year)];
              return (
                <tr key={p.year}>
                  <td className="py-2 pr-3 text-(--text)">{p.year}</td>
                  <td className="py-2 pr-3 text-right text-(--text)">{a ? nf.format(intlPax(a)) : "—"}</td>
                  <td className="py-2 pr-3 text-right text-(--text)">{nf.format(sumMonths(data.japan.taiwan, p.year) ?? 0)}</td>
                  <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.taiwan === null ? "—" : p.taiwan.toFixed(0)}</td>
                  <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{p.japan === null ? "—" : p.japan.toFixed(0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-(--muted) font-mono">單位：人次。機場＝國際＋兩岸航線旅客（民航局）；訪日＝台灣國籍入境日本（JNTO）；指數以 2019 年為 100。</p>

      <h2 className={h2}>
        {ymLabel(period)}各機場 · Airports
      </h2>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="各機場旅客數表格，可左右捲動">
        <table className="w-full text-sm font-light">
          <thead>
            <tr className="border-b border-(--border)">
              <th className={th}>機場</th>
              <th className={`${th} text-right`}>國際＋兩岸</th>
              <th className={`${th} text-right`}>國內</th>
              <th className={`${th} text-right`}>合計</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border) font-mono">
            {topAirports.map((a) => (
              <tr key={a.name}>
                {/* 機場全名在手機上會折成「臺灣桃園國際機／場」：Phrase 只在詞之間換行、balance 讓兩行一樣長 →「臺灣桃園／國際機場」 */}
                <td className="py-2 pr-3 text-(--text) font-sans text-balance">
                  <Phrase>{a.name}</Phrase>
                </td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.intl + a.cross)}</td>
                <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(a.domestic)}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(a.total)}</td>
              </tr>
            ))}
            {restTotal > 0 && (
              <tr>
                <td className="py-2 pr-3 text-(--muted) font-sans">其他 {airports.length - topAirports.length} 座機場</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">—</td>
                <td className="py-2 pr-3 text-right text-(--muted)">{nf.format(restTotal)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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

      <ToolNote href="/tools/air-travel-stats">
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

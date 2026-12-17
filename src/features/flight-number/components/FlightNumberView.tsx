import Link from "next/link";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import FlightResult, { flightHref } from "@/features/flight-number/components/FlightResult";
import SearchForm from "@/features/flight-number/components/SearchForm";
import ByDateBlock, { type ByDateParams } from "@/features/flight-number/components/ByDateBlock";
import { loadLookup } from "@/features/flight-number/lib/load";
import { coverage } from "@/features/flight-number/lib/schedule";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import type { Route } from "next";
import type { Locale } from "@/shared/i18n/config";

// 班號查詢 /tools/flight-number（2026-12-10，後台待辦「【GSC】班號搜尋」，工具整併研究報告 N3）。中文頁、英文頁共用這個畫面（locale）。
// 輸入 CI110、IT 720、B7 8689 這類班號 → 航空公司、起降機場、表定時間（台灣時間＋當地時間）、週幾飛、今天的即時狀態。
// 資料全部是站上本來就有的（沒有新增外部請求，TDX 每分鐘 5 次的額度一次都沒動）：台日直飛班表 public/air-schedule/tw-jp.json、
// 小港與福岡的機場看板（3 分鐘快取）、小港看板歷史 data/airport-delays.json、自家雷達的「某天有沒有收到」日期索引。細節在 lib/lookup.ts。
// 做法：GET 表單 ?q=（網址可分享、不靠 JS）；Cache Components：頁首、輸入框、說明是外殼，查詢結果在 <Suspense> 裡（loadLookup 先 connection() 再讀「現在」）。
// ⚠️ 隱私：雷達只寫「高雄機場周圍」與日期，不顯示位置、涵蓋範圍、時間（features/radar 的規則）。

const EXAMPLES = ["CI110", "IT241", "BR101", "CI103", "JL5126"];

function Examples({ en }: { en: boolean }) {
  return (
    <div className="mt-5">
      <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{en ? "Try one" : "試試看"}</p>
      <ul className="flex flex-wrap gap-2">
        {EXAMPLES.map((code) => (
          <li key={code}>
            <Link
              href={flightHref(en, code)}
              className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm font-mono hover:border-(--accent) hover:text-(--accent) transition-colors"
            >
              {code}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Result({ en, q }: { en: boolean; q: Promise<string> }) {
  const input = await q;
  const lookup = await loadLookup(input);
  return (
    <>
      {/* 輸入框跟結果同一個邊界：查完輸入框留著剛輸入的字（fallback 是空的同款輸入框，版面不會跳） */}
      <SearchForm en={en} defaultValue={input} />
      {lookup.kind === "empty" ? <Examples en={en} /> : <div className="mt-8 scroll-mt-20" id="result"><FlightResult lookup={lookup} en={en} /></div>}
    </>
  );
}

type Params = { q?: string | string[] } & { d?: string | string[]; from?: string | string[]; to?: string | string[] };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function ByDate({ en, params }: { en: boolean; params: Promise<ByDateParams> }) {
  return <ByDateBlock en={en} params={await params} />;
}

export default function FlightNumberView({ locale = "zh-Hant", searchParams }: { locale?: Locale; searchParams: Promise<Params> }) {
  const en = locale === "en";
  const c = coverage();
  const q = searchParams.then((p) => one(p.q) ?? "");
  const byDate = searchParams.then((p): ByDateParams => ({ d: one(p.d), from: one(p.from), to: one(p.to) }));
  const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Flight Number"
      title={en ? <>Flight Number Lookup</> : <>班號查詢</>}
      intro={
        en
          ? "Type a flight number such as CI110, IT 720 or B7 8689 to see the airline, the two airports, scheduled times, which days it flies and today's live status."
          : "輸入班號（CI110、IT 720、B7 8689 都行），看這班是哪家航空公司、飛哪兩個機場、幾點起降、週幾飛，以及今天的即時狀態。"
      }
    >
      <ToolJsonLd href="/tools/flight-number" locale={locale} />
      <Suspense
        fallback={
          <>
            <SearchForm en={en} />
            <LoadingBlock minHeight={160} label={en ? "Looking up…" : "查詢中…"} />
          </>
        }
      >
        <Result en={en} q={q} />
      </Suspense>
      <Suspense fallback={<ByDateBlock en={en} params={{}} />}>
        <ByDate en={en} params={byDate} />
      </Suspense>
      <ToolFaq href="/tools/flight-number" locale={locale} />
      <ToolNote locale={locale} related={<RelatedPostsForTool href="/tools/flight-number" inFold locale={locale} />}>
        {en ? (
          <>
            <p>
              Scheduled times come from the Ministry of Transportation and Communications{" "}
              <a href="https://tdx.transportdata.tw/" className={link} target="_blank" rel="noopener">Transport Data eXchange (TDX)</a>{" "}
              timetable of Taiwan–Japan nonstop flights ({c.operating} operated flight numbers, {c.searchable} searchable numbers including codeshares, {c.airports} airports; fetched {AIR_SCHEDULE_UPDATED}, covering about four weeks, refreshed weekly). Open data under the{" "}
              <a href="https://data.gov.tw/license" className={link} target="_blank" rel="noopener">Taiwan Open Government Data License</a>.
            </p>
            <p>
              Live status comes from the Kaohsiung and Fukuoka airport boards (refreshed every 3 minutes; if an airport is unreachable the last data is shown). The 28-day history is this site&rsquo;s own record of the Kaohsiung board since 25 November. Times in the timetable are local; flight time is computed from the schedule, not measured. Always confirm with the airline before you travel.
            </p>
            <p>
              Related: <Link href={toolPath("en", "/airports/khh")} className={link}>Kaohsiung airport flights</Link> and <Link href={toolPath("en", "/tools/airport-distance")} className={link}>airport distance &amp; arrival time</Link>.
            </p>
          </>
        ) : (
          <>
            <p>
              表定時間來自交通部{" "}
              <a href="https://tdx.transportdata.tw/" className={link} target="_blank" rel="noopener">運輸資料流通服務平臺（TDX）</a>{" "}
              的台灣⇄日本直飛班表（{c.operating} 個營運班號、含共掛共 {c.searchable} 個可查、{c.airports} 個機場；{AIR_SCHEDULE_UPDATED} 抓取、涵蓋未來約 4 週，每週更新）。依{" "}
              <a href="https://data.gov.tw/license" className={link} target="_blank" rel="noopener">政府資料開放授權條款</a>{" "}
              使用。
            </p>
            <p>
              即時狀態來自小港與福岡兩座機場的看板（每 3 分鐘更新，機場網站抓不到時給上一次的資料）；近 28 天的紀錄是本站自己從 11/25 起每 20 分鐘記一次的小港看板。表定時間是各機場的當地時間，飛行時間是用班表算的、不是實測。出發前請再向航空公司確認。
            </p>
            <p>
              相關：<Link href={"/airports/khh" as Route} className={link}>小港機場航班動態</Link>、<Link href={"/tools/airport-distance" as Route} className={link}>機場距離・抵達時間</Link>。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}

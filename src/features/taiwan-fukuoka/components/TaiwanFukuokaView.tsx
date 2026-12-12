import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import AutoRefresh from "@/shared/tool-kit/AutoRefresh";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { getBoards, taiwanFuk, type Flight } from "@/features/airports/lib/airport-board";
import TimeLegend from "@/features/airports/components/TimeLegend";
import { airlineName } from "@/features/flight-number/lib/airlines";
import { STATUS_EN, TW_AIRPORT_EN } from "@/features/airports/lib/board-en";
import { STATUS_JA, TW_AIRPORT_JA } from "@/features/airports/lib/board-ja";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";
import type { Route } from "next";

// 台灣 ⇄ 福岡直飛（TODO J2，2026-11-24，使用者把「高雄 ⇄ 福岡」改成「台灣各機場」）。
// 福岡空港的看板（/airports 已經在抓、3 分鐘快取）本來就有每班的出發／抵達機場，篩出台灣的就是全部直飛，不用另外接桃園機場。
// 2026-12-02 雙語版：頁面本體從 (zh)/tools/taiwan-fukuoka/page.tsx 搬到這裡，中英共用（locale）；英文版把狀態、機場名換成英文（features/airports/lib/board-en.ts），
// 資料來源、解析、快取都跟中文頁同一份。

const tone = (f: Flight) =>
  f.kind === "cancelled" || f.kind === "delayed" ? "text-(--warn)" : f.kind === "active" ? "text-(--accent)" : f.kind === "done" ? "text-(--muted)" : "text-(--text)";

const hasHan = (s: string) => /\p{Script=Han}/u.test(s);
// 時間＋狀態一欄、班號＋航空公司一欄；欄寬固定，兩張卡片的欄對得齊
const ROW = "grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-3";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

function List({ title, flights, locale }: { title: string; flights: Flight[]; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <div className="border border-(--border) rounded-sm p-5">
      <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-3">{title}</p>
      {flights.length === 0 ? (
        <p className="text-sm text-(--muted) font-light">{ja ? "本日の便はありません" : en ? "No flights today" : "今天沒有班機"}</p>
      ) : (
        <>
          {/* 欄名（2026-12-13，Meta AI P0-12）：手機上每列兩個時間，沒欄名猜不到哪個是表定；圖例在整段航班表的上方（TimeLegend） */}
          <div className={`${ROW} text-[11px] text-(--muted) font-mono tracking-wide pb-2 border-b border-(--border)`} aria-hidden>
            <span>{ja ? "時刻・状況" : en ? "Time/status" : "時間・狀態"}</span>
            <span>{ja ? "便名・航空会社" : en ? "Flight · airline" : "班號・航空公司"}</span>
          </div>
          <ul className="divide-y divide-(--border)">
            {flights.map((f) => {
              // 英文版：狀態換成英文；對照表沒有的（看板多出新狀態）原樣顯示並標 lang，避免英文頁出現沒標語言的漢字
              const status = ja ? (STATUS_JA[f.status] ?? f.status) : en ? (STATUS_EN[f.status] ?? f.status) : f.status;
              // 航空公司：中文頁用中文名、英文頁用英文短名（STARLUX AIRLINES 在窄欄會斷成三行）；對照表沒有的才退回看板的字
              const prefix = f.code.match(/^[A-Z0-9]{2}/)?.[0] ?? "";
              const airline = ja ? f.airline : (airlineName(prefix, en) ?? f.airline);
              return (
                <li key={f.code + f.sched} className={`${ROW} py-2.5 text-sm font-light`}>
                  <span className="min-w-0">
                    <span className="block font-mono">
                      <span className={f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
                    </span>
                    {f.changed && <span className={`block font-mono ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
                    <span className={`block text-xs break-keep ${tone(f)}`} lang={(en || ja) && hasHan(status) && status === f.status ? "zh-Hant" : undefined}>
                      {status}
                    </span>
                  </span>
                  <span className="min-w-0 flex items-baseline gap-2">
                    <span className="font-mono text-(--text) shrink-0">{f.code}</span>
                    <span className="text-(--muted) text-xs truncate" title={airline} lang={(en || ja) && hasHan(airline) ? "ja" : undefined}>
                      {airline}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

async function TaiwanFukuokaContent({ locale }: { locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  const en = locale === "en";
  const ja = locale === "ja";
  const { fuk } = await getBoards();
  const groups = taiwanFuk(fuk?.value ?? null).map((g) => ({ ...g, label: ja ? (TW_AIRPORT_JA[g.code] ?? g.name) : en ? (TW_AIRPORT_EN[g.code] ?? g.name) : g.name }));
  const total = groups.reduce((n, g) => n + g.toFuk.length + g.fromFuk.length, 0);

  return (
    <Shell locale={locale}>
      <AutoRefresh everyMs={3 * 60_000} />
      {!fuk ? (
        <p className="text-sm text-(--muted) font-light">{ja ? "福岡空港の運航情報を取得できませんでした。しばらくしてからもう一度ご覧ください。" : en ? "Fukuoka Airport's flight data cannot be read right now. Please check back later." : "福岡空港的航班資料暫時讀不到，晚點再來看看。"}</p>
      ) : (
        <>
          <p className="text-sm font-light text-(--text) mb-10">
            {ja ? (
              <>
                本日は全部で <span className="font-mono text-(--accent)">{total}</span> 便：
                {groups.map((g) => `${g.label} ${g.toFuk.length + g.fromFuk.length}便`).join("、") || "直行便はありません"}
              </>
            ) : en ? (
              <>
                <span className="font-mono text-(--accent)">{total}</span> {total === 1 ? "flight" : "flights"} today:{" "}
                {groups.map((g) => `${g.label} ${g.toFuk.length + g.fromFuk.length}`).join(", ") || "no direct flights"}
              </>
            ) : (
              <>
                今天共 <span className="font-mono text-(--accent)">{total}</span> 班：
                {groups.map((g) => `${g.name} ${g.toFuk.length + g.fromFuk.length} 班`).join("、") || "沒有直飛班機"}
              </>
            )}
          </p>
          {/* 依出發機場跳轉（2026-12-02）：班次多的時候不用一路捲；純錨點、不需要 JS */}
          {groups.length > 1 && (
            <nav aria-label={ja ? "空港を選ぶ" : en ? "Jump to airport" : "選機場"} className="-mt-5 mb-10 flex flex-wrap gap-2">
              {groups.map((g) => (
                <a
                  key={g.code}
                  href={`#${g.code.toLowerCase()}`}
                  className="inline-flex items-center px-3 py-1 min-h-11 sm:min-h-0 text-xs rounded-sm border border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors"
                >
                  {g.label}
                  <span className="ml-1.5 font-mono">{g.toFuk.length + g.fromFuk.length}</span>
                </a>
              ))}
            </nav>
          )}
          <TimeLegend locale={locale} className="-mt-4 mb-8" />
          {groups.map((g) => (
            <section key={g.code} id={g.code.toLowerCase()} className="mb-12 scroll-mt-24">
              <SectionHeading en={en || ja ? undefined : `${g.code} ⇄ FUK`}>{ja ? `${g.label} ⇄ 福岡（${g.code} ⇄ FUK）` : en ? `${g.label} ⇄ Fukuoka (${g.code} ⇄ FUK)` : `${g.name} ⇄ 福岡`}</SectionHeading>
              <div className="grid sm:grid-cols-2 gap-4">
                <List locale={locale} title={ja ? `${g.label} → 福岡（到着時刻）` : en ? `${g.label} → Fukuoka (arrival time)` : `${g.name} → 福岡（抵達時間）`} flights={g.toFuk} />
                <List locale={locale} title={ja ? `福岡 → ${g.label}（出発時刻）` : en ? `Fukuoka → ${g.label} (departure time)` : `福岡 → ${g.name}（起飛時間）`} flights={g.fromFuk} />
              </div>
            </section>
          ))}
        </>
      )}
      <ToolFaq href="/tools/taiwan-fukuoka" locale={locale} />
      <ToolNote locale={locale} related={<RelatedPostsForTool href="/tools/taiwan-fukuoka" inFold locale={locale} />}>
        {ja ? (
          <>
            <p>
              データは福岡空港の公式サイトの運航情報から取得していて、3分ごとに更新されます。遅延・欠航は各航空会社の発表が優先されます。共同運航便（同じ便に複数の便名がつくもの）は、運航する便だけを載せています。
            </p>
            <p>
              高雄（小港）空港と福岡空港の全便の運航情報は、中国語のページ{" "}
              <Link href="/airports" className={link} lang="zh-Hant" hrefLang="zh-Hant">
                機場時刻表（中国語）
              </Link>
              {" "}にあります。
            </p>
          </>
        ) : en ? (
          <>
            <p>
              The data comes from Fukuoka Airport&rsquo;s flight board and refreshes every 3 minutes; delays and cancellations are as announced by the airlines. For codeshare flights (one flight sold under several codes) only the operating flight is listed.
            </p>
            <p>
              The full boards for Kaohsiung (Siaogang) and Fukuoka are on the airport timetable page, which is in Chinese:{" "}
              <Link href="/airports" className={link}>
                airport timetable
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              資料來自福岡空港官網的航班看板，每 3 分鐘更新；延誤、取消以航空公司公告為準。聯營航班（同一班不同代碼）只列主航班。
            </p>
            <p>
              出發前看{" "}
              <Link href="/tools/fukuoka-weather" className={link}>
                福岡現在天氣與穿搭
              </Link>
              ，日幣換匯看{" "}
              <Link href="/tools/jpy" className={link}>
                日幣比價
              </Link>
              。高雄小港、福岡兩個機場的完整看板在{" "}
              <Link href="/airports" className={link}>
                機場時刻表
              </Link>
              。
            </p>
          </>
        )}
      </ToolNote>
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components，TODO C13）
function Shell({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <PageShell
      locale={locale}
      backHref={(ja ? "/ja/tools" : en ? (toolPath("en", "/tools") as string) : "/tools") as Route}
      backLabel={ja ? "旅行ツール一覧" : en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · TW ⇄ FUK"
      title={ja ? <>福岡〜台湾 直行便（今日の運航状況）</> : en ? <>Taiwan ⇄ Fukuoka Direct Flights</> : <>台灣 ⇄ 福岡直飛</>}
      intro={
        ja
          ? "台湾の各空港と福岡空港を結ぶ、今日の直行便の一覧です。時刻はすべて福岡（日本）時間で、台湾より1時間早い時刻です。このページを開いている間は自動で更新されます。"
          : en
          ? "Every direct flight today between Taiwan's airports and Fukuoka. All times are Fukuoka (Japan) time, which is 1 hour ahead of Taiwan; the page refreshes itself while it is open."
          : "今天台灣各機場跟福岡之間的全部直飛班機。時間都是福岡（日本）時間，比台灣快 1 小時；開著這頁會自己刷新。"
      }
    >
      <ToolJsonLd href="/tools/taiwan-fukuoka" locale={locale} />
      {children}
    </PageShell>
  );
}

export default function TaiwanFukuokaView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <LoadingBlock label={locale === "ja" ? "本日の便を読み込み中…" : locale === "en" ? "Loading today's flights…" : "讀取今天的班機中…"} minHeight={600} />
        </Shell>
      }
    >
      <TaiwanFukuokaContent locale={locale} />
    </Suspense>
  );
}

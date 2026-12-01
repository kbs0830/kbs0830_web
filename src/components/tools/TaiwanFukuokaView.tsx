import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import AutoRefresh from "@/components/live/AutoRefresh";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { getBoards, taiwanFuk, type Flight } from "@/lib/travel/airport-board";
import { STATUS_EN, TW_AIRPORT_EN } from "@/lib/travel/board-en";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

// 台灣 ⇄ 福岡直飛（TODO J2，2026-11-24，使用者把「高雄 ⇄ 福岡」改成「台灣各機場」）。
// 福岡空港的看板（/airports 已經在抓、3 分鐘快取）本來就有每班的出發／抵達機場，篩出台灣的就是全部直飛，不用另外接桃園機場。
// 2026-12-02 雙語版：頁面本體從 (zh)/tools/taiwan-fukuoka/page.tsx 搬到這裡，中英共用（locale）；英文版把狀態、機場名換成英文（lib/travel/board-en.ts），
// 資料來源、解析、快取都跟中文頁同一份。

const tone = (f: Flight) =>
  f.kind === "cancelled" || f.kind === "delayed" ? "text-(--warn)" : f.kind === "active" ? "text-(--accent)" : f.kind === "done" ? "text-(--muted)" : "text-(--text)";

const hasHan = (s: string) => /\p{Script=Han}/u.test(s);
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

function List({ title, flights, en }: { title: string; flights: Flight[]; en: boolean }) {
  return (
    <div className="border border-(--border) rounded-sm p-5">
      <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-3">{title}</p>
      {flights.length === 0 ? (
        <p className="text-sm text-(--muted) font-light">{en ? "No flights today" : "今天沒有班機"}</p>
      ) : (
        <ul className="space-y-2.5">
          {flights.map((f) => {
            // 英文版：狀態換成英文；對照表沒有的（看板多出新狀態）原樣顯示並標 lang，避免英文頁出現沒標語言的漢字
            const status = en ? (STATUS_EN[f.status] ?? f.status) : f.status;
            return (
              <li key={f.code + f.sched} className="flex items-baseline gap-3 text-sm font-light flex-wrap">
                <span className="font-mono">
                  <span className={f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
                  {f.changed && <span className={`ml-1.5 ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
                </span>
                <span className="font-mono text-(--text)">{f.code}</span>
                <span className="text-(--muted) text-xs" lang={en && hasHan(f.airline) ? "ja" : undefined}>
                  {f.airline}
                </span>
                <span className={`ml-auto ${tone(f)}`} lang={en && hasHan(status) ? "zh-Hant" : undefined}>
                  {status}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

async function TaiwanFukuokaContent({ locale }: { locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  const en = locale === "en";
  const { fuk } = await getBoards();
  const groups = taiwanFuk(fuk?.value ?? null).map((g) => ({ ...g, label: en ? (TW_AIRPORT_EN[g.code] ?? g.name) : g.name }));
  const total = groups.reduce((n, g) => n + g.toFuk.length + g.fromFuk.length, 0);

  return (
    <Shell locale={locale}>
      <AutoRefresh everyMs={3 * 60_000} />
      {!fuk ? (
        <p className="text-sm text-(--muted) font-light">{en ? "Fukuoka Airport's flight data cannot be read right now. Please check back later." : "福岡空港的航班資料暫時讀不到，晚點再來看看。"}</p>
      ) : (
        <>
          <p className="text-sm font-light text-(--text) mb-10">
            {en ? (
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
          {groups.map((g) => (
            <section key={g.code} className="mb-12">
              <SectionHeading en={en ? undefined : `${g.code} ⇄ FUK`}>{en ? `${g.label} ⇄ Fukuoka (${g.code} ⇄ FUK)` : `${g.name} ⇄ 福岡`}</SectionHeading>
              <div className="grid sm:grid-cols-2 gap-4">
                <List en={en} title={en ? `${g.label} → Fukuoka (arrival time)` : `${g.name} → 福岡（抵達時間）`} flights={g.toFuk} />
                <List en={en} title={en ? `Fukuoka → ${g.label} (departure time)` : `福岡 → ${g.name}（起飛時間）`} flights={g.fromFuk} />
              </div>
            </section>
          ))}
        </>
      )}
      <ToolFaq href="/tools/taiwan-fukuoka" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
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
              高雄小港、福岡兩個機場的完整看板在{" "}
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
  return (
    <PageShell
      locale={locale}
      backHref={en ? toolPath("en", "/tools") : "/tools"}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · TW ⇄ FUK"
      title={en ? <>Taiwan ⇄ Fukuoka Direct Flights</> : <>台灣 ⇄ 福岡直飛</>}
      intro={
        en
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
          <LoadingBlock label={locale === "en" ? "Loading today's flights…" : "讀取今天的班機中…"} minHeight={600} />
        </Shell>
      }
    >
      <TaiwanFukuokaContent locale={locale} />
    </Suspense>
  );
}

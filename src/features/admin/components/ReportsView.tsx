import type { Route } from "next";
import Link from "next/link";
import SectionHeading from "@/shared/ui/SectionHeading";
import { BarChart, ShareList } from "@/shared/ui/StatCharts";
import { PERIOD_NAMES, buildReport, delta, resolveRange, type Entry, type Period, type Report, type ReportRange } from "@/features/stats/lib/reports";
import { nf, monthDay as md, regionName, twDateTime } from "@/shared/format";
import { pageTitle } from "@/features/seo/lib/page-title";
import { readSearchConsole, type GscCache } from "@/features/stats/lib/search-console";
import { readSearchIndex, type SearchIndex } from "@/features/stats/lib/search-index";
import { readFeedbackSummary, REASON_LABEL, type FeedbackSummary } from "@/features/stats/lib/feedback";
import { getAllPosts } from "@/features/blog/lib/blog";
import { connection } from "next/server";
import type { ViewModel } from "@/features/admin/components/AdminView";
import { AdminTiles } from "@/features/admin/components/AdminParts";
import LogList from "@/features/admin/components/LogList";
import { mailModel } from "@/features/admin/lib/views";

// 日報／週報／月報的內容（2026-11-26 從公開的 /reports 搬進站長後台，TODO G8；使用者 11/25：「我之後再挪到私人的管理者裡面」）。
// 頁面在 app/admin/reports/page.tsx（AdminShell＋Suspense），舊網址 /reports 回 404。資料跟寄信是同一份 features/stats/lib/reports.ts。
// 週報、月報另外寄信（scripts/report-mail.ps1），日報只在這裡看。
const N = (n: number) => nf.format(n);
const twTime = twDateTime;
const PERIODS: Period[] = ["day", "week", "month"];
const RAW_NAMES: Record<string, string> = { browser: "瀏覽器", ai: "AI 爬蟲", search: "搜尋引擎", bot: "其他機器人" };
const RESULT_NAMES = { ok: "成功", failed: "失敗", rollback: "退回", running: "進行中" } as const;
const RESTART_NAMES = { site: "網站", tunnel: "外網", runner: "CI runner" } as const;

const BASE = "/admin/reports";

function Kpi({ label, value, cmp }: { label: string; value: string; cmp?: string }) {
  return (
    <div className="bg-(--bg) px-3 py-2 sm:px-4 sm:py-4 flex flex-col-reverse">
      <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
        {label}
        {cmp && <span className="block mt-0.5">{cmp}</span>}
      </dt>
      <dd className="text-lg sm:text-xl font-light text-(--text) font-mono sm:mb-1">{value}</dd>
    </div>
  );
}

// 2026-12-11（三家 AI 討論 C7）：報表手機 9.9 屏、沒有目錄。改成
//   ① 頂端 sticky 段落 chip（黏在後台分頁列下面），點了跳到那一段
//   ② 每個清單預設只列前 5 筆，其餘點「其餘 N 筆」；每段的次要明細收進「更多明細」<details>（全站 <details> 已有展開動畫）
//   ③ 段標題旁直接寫「比上期 ±%」，不用捲到 KPI 才知道是升是降
// 收合只省閱讀、不省伺服器計算（資料照樣一次讀完，demo 共用同一套畫面）
// 每段外面只留「數字格＋最多一個主清單」，長說明也收進「更多明細」：手機 9.9 → 目標 ≤ 4 屏
const TOP = 5;
/** 段落 chip 黏在後台分頁列（AdminNav，高 53px）下面；段落標題捲過去時要讓出兩條黏住的列 */
const SECTIONS = [
  { id: "rep-visitors", label: "訪客" },
  { id: "rep-traffic", label: "流量" },
  { id: "rep-ops", label: "維運" },
  { id: "rep-radar", label: "雷達" },
  { id: "rep-khh", label: "機場" },
  { id: "rep-gsc", label: "搜尋" },
  { id: "rep-index", label: "收錄" },
  { id: "rep-feedback", label: "回饋" },
  { id: "rep-changes", label: "更新" },
  { id: "rep-mail", label: "寄信" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

/** 比上期幾 %：前一期是 0 就不寫（沒得比） */
const pct = (cur: number, prev: number) => {
  if (prev <= 0) return null;
  const p = Math.round(((cur - prev) / prev) * 100);
  return `${p >= 0 ? "+" : ""}${p}%`;
};

function Block({ id, title, en, trend, children, note }: { id: SectionId; title: string; en: string; trend?: string | null; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section id={id} className="mb-8 sm:mb-12 min-w-0 scroll-mt-32">
      <div className="flex items-baseline gap-3 mb-3 sm:mb-4">
        <SectionHeading as="h2" en={en} className="">
          {title}
        </SectionHeading>
        {trend && <span className="ml-auto shrink-0 font-mono text-[11px] text-(--muted)">{trend}</span>}
      </div>
      {children}
      {note && <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">{note}</p>}
    </section>
  );
}

/** 一段的次要明細：預設收起來，標題列寫裡面有什麼（≥ 44px 整條可點） */
function More({ what, children }: { what: string; children: React.ReactNode }) {
  return (
    <details className="group/more mt-4 sm:mt-6 border-y border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 text-sm text-(--muted) hover:text-(--text) transition-colors [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="font-mono transition-transform duration-300 ease-(--ease-ma) group-open/more:rotate-45">+</span>
        <span className="min-w-0">
          更多明細<span className="text-xs font-light">　{what}</span>
        </span>
      </summary>
      <div className="space-y-8 pt-2 pb-6">{children}</div>
    </details>
  );
}

/** 清單只列前 5 筆，其餘收進「其餘 N 筆」；比例照全部的總數算 */
function Rest({ count, children }: { count: number; children: React.ReactNode }) {
  if (count <= 0) return null;
  return (
    <details className="group/rest">
      <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-xs text-(--accent) [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open/rest:rotate-90">▸</span>
        其餘 {count} 筆
      </summary>
      {children}
    </details>
  );
}

function Shares({ label, entries, total }: { label?: string; entries: Entry[]; total?: number }) {
  if (!entries.length) return null;
  const sum = total ?? entries.reduce((n, [, v]) => n + v, 0);
  return (
    <div className="min-w-0">
      {label && <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{label}</p>}
      <ShareList entries={entries.slice(0, TOP)} total={sum} />
      <Rest count={entries.length - TOP}>
        <ShareList entries={entries.slice(TOP)} total={sum} />
      </Rest>
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-(--muted) font-light">{children}</p>;

export default async function ReportsView({ searchParams }: { searchParams: Promise<{ p?: string; d?: string }> }) {
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  const sp = await searchParams;
  const period: Period = sp.p === "week" || sp.p === "month" ? sp.p : "day";
  const range = resolveRange(period, sp.d);
  return (
    <ReportsBody
      period={period}
      range={range}
      r={buildReport(range)}
      gsc={readSearchConsole()}
      gscIndex={readSearchIndex()}
      postTitles={new Map(getAllPosts().map((p) => [p.slug, p.title]))}
      feedback={readFeedbackSummary()}
      mail={mailModel()}
      base={BASE}
    />
  );
}

/**
 * 報表的畫面（只畫、不讀資料）。真的後台（ReportsView）傳真資料；訪客參觀 /demo/admin/reports 傳 features/admin/lib/demo-reports.ts 的範例，
 * demo＝true 時期間切換（日／週／月、前後一期）換成一行「範例資料」說明，不能點（訪客參觀要跟著後台更新，2026-11-29）。
 */
export function ReportsBody({
  period,
  range,
  r,
  gsc,
  gscIndex,
  postTitles,
  feedback,
  mail,
  base,
  demo = false,
}: {
  period: Period;
  range: ReportRange;
  r: Report;
  gsc: GscCache | null;
  gscIndex: SearchIndex | null;
  postTitles: Map<string, string>;
  feedback: FeedbackSummary[];
  /** 寄信段（2026-12-14 從 /admin/mail 併進來；寄信頁轉址到 #rep-mail）：跟期間無關，最後一段 */
  mail?: ViewModel;
  base: string;
  demo?: boolean;
}) {
  const href = (p: Period, d?: string) => (d ? `${base}?p=${p}&d=${d}` : `${base}?p=${p}`) as Route;
  const v = r.visitors;
  const cmpLabel = period === "day" ? "前一天" : period === "week" ? "上週" : "上個月";
  const cmp = (cur: number, prev: number) => `${cmpLabel} ${N(prev)}${delta(cur, prev)}`;
  const sessionsTotal = r.direct != null ? r.direct + r.refKinds.reduce((n, [, c]) => n + c, 0) : undefined;
  const vs = (cur: number, prev: number, label = cmpLabel) => {
    const p = pct(cur, prev);
    return p ? `比${label} ${p}` : null;
  };
  const cf = r.cloudflare && r.cloudflare.cur.days > 0 ? r.cloudflare : null;
  // 有哪幾段（沒資料的段落整段不畫，chip 也不列）
  const present = new Set<SectionId>(["rep-visitors", "rep-traffic", "rep-ops", "rep-radar", "rep-khh", "rep-changes"]);
  if (gsc) present.add("rep-gsc");
  if (gscIndex) present.add("rep-index");
  if (feedback.length > 0) present.add("rep-feedback");
  if (mail) present.add("rep-mail");

  return (
    <>
      {/* 期間切換：日／週／月，跟前後一期 */}
      {demo ? (
        <p className="mb-6 sm:mb-8 border border-(--border) rounded-sm bg-(--surface) px-3 py-2.5 sm:px-4 sm:py-3 text-xs sm:text-sm font-light leading-relaxed">
          <span className="font-mono">{range.label}</span>　範例資料（一週）。真的後台可以切日報／週報／月報、看前後一期；這裡的數字是編的，只示範有哪些欄位。
        </p>
      ) : (
      <nav aria-label="報表期間" className="mb-8 space-y-4">
        <div className="grid grid-cols-3 border border-(--border) rounded-sm overflow-hidden text-sm">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={href(p, range.from)}
              aria-current={p === period ? "page" : undefined}
              className={`py-2.5 text-center transition-colors duration-200 ${p === period ? "bg-(--accent) text-(--bg)" : "text-(--muted) hover:text-(--text) hover:bg-(--surface)"}`}
            >
              {PERIOD_NAMES[p]}
            </Link>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <Link href={href(period, range.prevAnchor)} className="text-sm text-(--muted) hover:text-(--accent) px-2 py-2 -mx-2 whitespace-nowrap">
            ← {cmpLabel}
          </Link>
          <p className="font-mono text-sm text-(--text) text-center min-w-0">
            {range.label}
            {range.partial ? (
              <span className="block text-[11px] text-(--muted)">算到 {md(range.end)}（還沒結束）</span>
            ) : range.today ? (
              <span className="block text-[11px] text-(--muted)">今天還沒過完</span>
            ) : null}
          </p>
          {range.nextAnchor ? (
            <Link href={href(period, range.nextAnchor)} className="text-sm text-(--muted) hover:text-(--accent) px-2 py-2 -mx-2 whitespace-nowrap">
              {period === "day" ? "後一天" : period === "week" ? "下週" : "下個月"} →
            </Link>
          ) : (
            <span className="invisible text-sm px-2 whitespace-nowrap" aria-hidden>
              {period === "day" ? "後一天" : period === "week" ? "下週" : "下個月"} →
            </span>
          )}
        </div>
      </nav>
      )}

      {/* 段落目錄：黏在後台分頁列下面，手機橫向捲 */}
      <nav
        aria-label="報表段落"
        className="sticky top-[53px] z-20 -mx-6 px-6 py-2 mb-6 overflow-x-clip bg-(--nav-bg) backdrop-blur-md border-b border-(--border)"
      >
        <ul className="flex w-full max-w-full min-w-0 gap-1.5 overflow-x-auto overscroll-x-contain whitespace-nowrap [scrollbar-width:none]">
          {SECTIONS.filter((x) => present.has(x.id)).map((x) => (
            <li key={x.id} className="shrink-0">
              <a
                href={`#${x.id}`}
                className="inline-flex items-center h-8 pill-3/8 rounded-full border border-(--border) text-xs text-(--muted) hover:text-(--text) hover:border-(--text) transition-colors"
              >
                {x.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-4">
        <Kpi label="真人瀏覽" value={N(v.cur.views)} cmp={cmp(v.cur.views, v.prev.views)} />
        <Kpi label="造訪" value={N(v.cur.sessions)} cmp={cmp(v.cur.sessions, v.prev.sessions)} />
        <Kpi label="新訪客" value={N(v.cur.newVisitors)} cmp={cmp(v.cur.newVisitors, v.prev.newVisitors)} />
        <Kpi label="可用率" value={r.uptime.pct != null ? `${r.uptime.pct}%` : "–"} cmp={`${N(r.uptime.checks)} 次檢查`} />
      </dl>
      <p className="text-xs text-(--muted) font-light mb-8 sm:mb-12 leading-relaxed">
        {range.partial ? `還沒結束的一期跟${cmpLabel}「同樣天數」比。` : range.today ? "今天還沒過完，跟昨天整天比會偏低。" : ""}
        真人＝真的執行 JS 的瀏覽器，不含機器人與站長。
      </p>

      <Block
        id="rep-visitors"
        title="真人訪客"
        en="Visitors"
        trend={vs(v.cur.views, v.prev.views)}
        note={r.detailSince && r.detailSince !== range.from ? `熱門頁面、來源、國家、裝置是 ${md(r.detailSince)} 起才逐日記的，之前只有總數。` : r.detailSince ? undefined : "這段期間還沒有逐日的分類（2026-11-25 起才開始記）。"}
      >
        <div className="border border-(--border) rounded-sm bg-(--bg) p-4 sm:p-5 mb-6 sm:mb-8">
          {period === "day" ? (
            v.hours ? (
              <BarChart
                label="這天每小時的真人瀏覽"
                bars={v.hours.map((n, h) => ({ key: String(h), value: n, title: `${h}:00–${h}:59：${n} 次瀏覽` }))}
                caption={
                  <>
                    <span>0 點</span>
                    <span>12 點</span>
                    <span>23 點</span>
                  </>
                }
              />
            ) : (
              <Empty>這天沒有逐小時的資料。</Empty>
            )
          ) : (
            <BarChart
              label="每天的真人瀏覽"
              bars={v.byDay.map((d) => ({ key: d.date, value: d.views, title: `${d.date}：${d.views} 次瀏覽 · ${d.sessions} 次造訪 · ${d.newVisitors} 位新訪客` }))}
              caption={
                <>
                  <span>{md(range.from)}</span>
                  <span>{md(range.to)}</span>
                </>
              }
            />
          )}
        </div>
        {/* 熱門頁面、來源只放這裡（C10：/admin/traffic 改成連過來） */}
        <Shares label="熱門頁面（瀏覽）" entries={r.pages.map(([path, n]): Entry => [pageTitle(path), n])} />
        {(r.refKinds.length > 0 || r.direct != null || r.countries.length > 0 || r.devices.length > 0) && (
          <More what="外部來源、來源網域、國家、裝置、瀏覽器、作業系統">
            <Shares label="外部來源（造訪）" entries={r.direct != null ? [["直接進入", r.direct], ...r.refKinds] : r.refKinds} total={sessionsTotal} />
            <Shares label="來源網域" entries={r.referrers} />
            <Shares label="國家（瀏覽）" entries={r.countries.map(([c, n]): Entry => [`${regionName(c)}`, n])} />
            <Shares label="裝置（造訪）" entries={r.devices} />
            <Shares label="瀏覽器" entries={r.browsers} />
            <Shares label="作業系統" entries={r.os} />
          </More>
        )}
      </Block>

      <Block
        id="rep-traffic"
        title="流量"
        en="Traffic"
        trend={cf ? vs(cf.cur.requests, cf.prev.requests) : r.raw?.prev ? vs(r.raw.cur.total, r.raw.prev.total) : null}
      >
        {r.cloudflare && r.cloudflare.cur.days > 0 ? (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            <Kpi label="Cloudflare 訪客" value={N(r.cloudflare.cur.uniques)} cmp={cmp(r.cloudflare.cur.uniques, r.cloudflare.prev.uniques)} />
            <Kpi label="頁面瀏覽" value={N(r.cloudflare.cur.pageViews)} cmp={cmp(r.cloudflare.cur.pageViews, r.cloudflare.prev.pageViews)} />
            <Kpi label="請求" value={N(r.cloudflare.cur.requests)} cmp={cmp(r.cloudflare.cur.requests, r.cloudflare.prev.requests)} />
            <Kpi
              label="快取命中率"
              value={r.cloudflare.cur.cachedOf ? `${((r.cloudflare.cur.cached / r.cloudflare.cur.cachedOf) * 100).toFixed(1)}%` : "–"}
              cmp={r.cloudflare.cur.cachedOf ? `${N(r.cloudflare.cur.cached)} 次沒到桌機` : "11/25 起才有"}
            />
          </dl>
        ) : (
          <div>
            <Empty>Cloudflare 這段還沒有數字（它用 UTC 日期、網站一小時抓一次）。</Empty>
          </div>
        )}
        <More what="到達主機的請求、爬蟲、404、外部連結、站內搜尋、Web Vitals">
          <p className="text-xs text-(--muted) font-light leading-relaxed">Cloudflare 含機器人、用 UTC 日期；到達主機的請求不含 Cloudflare 快取直接回的。</p>
          {r.raw ? (
            <Shares
              label={`到達主機的頁面請求：${N(r.raw.cur.total)}${r.raw.prev ? delta(r.raw.cur.total, r.raw.prev.total) : ""}`}
              entries={Object.entries(RAW_NAMES).map(([k, name]): Entry => [name, r.raw!.cur[k] ?? 0])}
              total={r.raw.cur.total}
            />
          ) : (
            <Empty>到達主機的請求 11/25 起才逐日記。</Empty>
          )}
          {r.raw && <Shares label="爬蟲" entries={r.raw.names} />}
          {r.notFound && (
            <div>
              <Shares label={`404：${N(r.notFound.total)} 次（掃描器另外 ${N(r.notFound.scanners)} 次）`} entries={r.notFound.paths} total={r.notFound.total} />
              {!r.notFound.total && <Empty>沒有 404（掃描器的不算）。</Empty>}
            </div>
          )}
          {r.go && <Shares label="外部連結點擊（/go/ 代號，真人）" entries={r.go} />}
          {r.siteSearch && (
            <div className="space-y-4">
              <Shares
                label={`站內搜尋前 20（Ctrl+K，共 ${N(r.siteSearch.total)} 次；括號是搜了沒結果的次數；匿名，只存字串與次數）`}
                entries={r.siteSearch.top.map(([t, n, miss]): Entry => [miss ? `${t}（沒結果 ${miss}）` : t, n])}
              />
              <Shares label="搜了沒結果的字（可以補內容的線索）" entries={r.siteSearch.misses} />
              <Shares label="搜尋後點了哪一頁" entries={r.siteSearch.clicks} />
            </div>
          )}
          {r.hero && <Shares label="首頁 3D 背景拿到哪一版（分頁）" entries={r.hero} />}
          {[
            { label: "首頁 Web Vitals p75（最近的樣本，不分期間；2026-11-27 前沒分手機桌機）", rows: r.vitals },
            { label: "首頁 Web Vitals p75：手機（2026-11-27 起才分，樣本還少）", rows: r.vitalsMobile },
          ].map(({ label, rows }) => rows && (
            <div key={label}>
              <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{label}</p>
              <ul className="border-y border-(--border) divide-y divide-(--border) font-mono text-sm">
                {rows.map((x) => (
                  <li key={x.metric} className="flex justify-between py-2">
                    <span>{x.metric}</span>
                    <span className="text-(--muted)">
                      {x.p75}
                      {x.metric === "CLS" ? "" : " ms"} · n={x.n}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {[
            { label: "站內換頁之後的 Web Vitals p75：桌機（全站合併；2026-12-01 起分開記，只有支援 Soft Navigations 的 Chrome 有）", rows: r.vitalsNav?.soft.desktop },
            { label: "站內換頁之後：手機", rows: r.vitalsNav?.soft.mobile },
            { label: "按上一頁從 bfcache 回來：桌機（n＝回來幾次）", rows: r.vitalsNav?.bfcache.desktop },
            { label: "按上一頁從 bfcache 回來：手機", rows: r.vitalsNav?.bfcache.mobile },
          ].map(({ label, rows }) => rows && (
            <div key={label}>
              <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{label}</p>
              <ul className="border-y border-(--border) divide-y divide-(--border) text-sm">
                {rows.map((x) => (
                  <li key={x.metric} className="py-2">
                    <p className="flex justify-between font-mono">
                      <span>{x.metric}</span>
                      <span className="text-(--muted)">
                        {x.p75}
                        {x.metric === "CLS" ? "" : " ms"} · n={x.n}
                        {x.good === null ? "" : ` · good ${x.good}`}
                      </span>
                    </p>
                    <p className="text-xs text-(--muted) font-light mt-0.5">{x.pages.join("、")}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {r.vitalsTargets?.map((m) => (
            <div key={m.metric}>
              <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">
                {m.metric} 是哪個元素造成的（全站最近 {m.total} 筆；超過 good 門檻的次數多的排前面；選擇器是訪客瀏覽器送來的，只當線索）
              </p>
              <ul className="border-y border-(--border) divide-y divide-(--border) text-sm">
                {m.rows.slice(0, TOP).map((x) => (
                  <li key={x.target} className="py-2">
                    <p className="font-mono text-xs break-all">{x.target}</p>
                    <p className="text-xs text-(--muted) font-light mt-0.5">
                      {x.n} 次 · 超標 {x.poor} · p75 {x.p75}
                      {m.metric === "CLS" ? "" : " ms"} · {x.pages.join("、")}
                    </p>
                  </li>
                ))}
              </ul>
              {m.rows.length > TOP && <p className="mt-1 text-xs font-light text-(--muted)">只列前 {TOP} 個，共 {m.rows.length} 個。</p>}
            </div>
          ))}
        </More>
      </Block>

      <Block id="rep-ops" title="維運" en="Operations">
        <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
          <li className="py-2.5 flex justify-between gap-4">
            <span>可用率</span>
            <span className="font-mono text-(--muted) text-right">
              {r.uptime.pct != null ? `${r.uptime.pct}%` : "–"} · 失敗 {r.uptime.down} 次{r.uptime.maint ? ` · 維修 ${r.uptime.maint}` : ""}
            </span>
          </li>
          <li className="py-2.5 flex justify-between gap-4">
            <span>部署</span>
            <span className="font-mono text-(--muted) text-right">
              成功 {r.deploys.ok} · 失敗 {r.deploys.failed} · 退回 {r.deploys.rollback}
              {r.deploys.avgSeconds ? ` · 平均 ${r.deploys.avgSeconds}s` : ""}
            </span>
          </li>
          <li className="py-2.5 flex justify-between gap-4">
            <span>watchdog</span>
            <span className="font-mono text-(--muted) text-right">
              自動救回 {r.restarts.filter((x) => x.auto).length} · 要人處理 {r.restarts.filter((x) => !x.auto).length}
            </span>
          </li>
          {/* 磁碟只在快滿（剩不到 10%）時放外面，其他的在「更多明細」 */}
          {r.disk.filter((d) => d.pct < 10).map((d) => (
            <li key={d.drive} className="py-2.5 flex justify-between gap-4">
              <span>磁碟 {d.drive}（現在）</span>
              <span className={`font-mono text-right ${d.pct < 10 ? "text-(--warn)" : "text-(--muted)"}`}>
                剩 {d.freeGb} GB · {d.pct}%
              </span>
            </li>
          ))}
        </ul>
        <More what={`抖動、磁碟、開機、重啟、部署失敗 ${r.boots.length + r.restarts.length + r.deploys.failed + r.deploys.rollback} 筆`}>
            <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
              <li className="py-2.5 flex justify-between gap-4">
                <span>抖動</span>
                <span className="font-mono text-(--muted) text-right">
                  外網 {r.jitter.tunnelOnce} · 本機 {r.jitter.localFail}
                </span>
              </li>
              {r.disk.filter((d) => d.pct >= 10).map((d) => (
                <li key={d.drive} className="py-2.5 flex justify-between gap-4">
                  <span>磁碟 {d.drive}（現在）</span>
                  <span className="font-mono text-right text-(--muted)">
                    剩 {d.freeGb} GB · {d.pct}%
                  </span>
                </li>
              ))}
            </ul>
          {(r.boots.length > 0 || r.restarts.length > 0 || r.deploys.failed + r.deploys.rollback > 0) && (
          <ul className="space-y-2 text-sm font-light">
            {r.boots.map((b) => (
              <li key={b.time}>
                <span className="font-mono text-(--muted) mr-2">{twTime(b.time)}</span>開機：{b.text}
              </li>
            ))}
            {r.restarts.map((x) => (
              <li key={x.time + x.kind} className={x.auto ? "" : "text-(--warn)"}>
                <span className="font-mono text-(--muted) mr-2">{twTime(x.time)}</span>
                {RESTART_NAMES[x.kind]}
                {x.auto ? "自動救回" : "出問題（要人處理）"}
              </li>
            ))}
            {r.deploys.list
              .filter((d) => d.result === "failed" || d.result === "rollback")
              .map((d) => (
                <li key={d.start} className="text-(--warn)">
                  <span className="font-mono text-(--muted) mr-2">{twTime(d.start)}</span>部署{RESULT_NAMES[d.result]}
                </li>
              ))}
          </ul>
          )}
        </More>
      </Block>

      <Block id="rep-radar" title="自家雷達" en="Radar">
        {r.radar ? (
          <>
            <dl className="grid grid-cols-3 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
              <Kpi label="架次" value={N(r.radar.unique)} />
              <Kpi label="最多同時" value={String(r.radar.peak)} />
              <Kpi label="在線" value={r.radar.onlinePct != null ? `${r.radar.onlinePct}%` : "–"} />
            </dl>
            {(r.radar.airlines.length > 0 || r.radar.types.length > 0) && (
              <More what="航空公司、機型">
                <Shares label="航空公司" entries={r.radar.airlines} />
                <Shares label="機型" entries={r.radar.types} />
              </More>
            )}
          </>
        ) : (
          <Empty>這段期間沒有雷達資料。</Empty>
        )}
      </Block>

      <Block id="rep-khh" title="小港機場" en="KHH delays" note="準點＝比表定晚 15 分鐘以內，只算已起飛／抵達／取消的班次。">
        {r.delays.flights > 0 ? (
          <>
            <dl className="grid grid-cols-3 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-6">
              <Kpi label="班次" value={N(r.delays.flights)} />
              <Kpi label="準點率" value={r.delays.onTimePct != null ? `${r.delays.onTimePct}%` : "–"} />
              <Kpi label="取消" value={String(r.delays.cancelled)} />
            </dl>
            {r.delays.worst.length > 0 && (
              <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
                {r.delays.worst.slice(0, TOP).map((w) => (
                  <li key={w.code + w.dir} className="py-2.5 flex justify-between gap-4">
                    <span className="min-w-0 truncate">
                      <span className="font-mono">{w.code}</span> {w.dir === "dep" ? "→" : "←"} {w.place}
                    </span>
                    <span className="font-mono text-(--muted) shrink-0">
                      平均晚 {w.avgDelay} 分 · {w.n} 班
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <Empty>這段期間還沒有紀錄。</Empty>
        )}
      </Block>

      {gsc && (
        <Block
          id="rep-gsc"
          title="Google 搜尋"
          en="Search Console"
          trend={vs(gsc.analytics.cur.clicks, gsc.analytics.prev.clicks, "前 28 天")}
        >
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            <Kpi label="點擊" value={N(gsc.analytics.cur.clicks)} cmp={cmp(gsc.analytics.cur.clicks, gsc.analytics.prev.clicks).replace(cmpLabel, "前 28 天")} />
            <Kpi label="曝光" value={N(gsc.analytics.cur.impressions)} cmp={cmp(gsc.analytics.cur.impressions, gsc.analytics.prev.impressions).replace(cmpLabel, "前 28 天")} />
            <Kpi label="點擊率" value={`${(gsc.analytics.cur.ctr * 100).toFixed(1)}%`} />
            <Kpi label="平均排名" value={gsc.analytics.cur.position ? gsc.analytics.cur.position.toFixed(1) : "–"} />
          </dl>
          <More what="搜尋字詞、被搜尋到的頁面">
            <p className="text-xs text-(--muted) font-light leading-relaxed">
              近 {gsc.analytics.days} 天（{gsc.analytics.range}，Google 的資料晚 2～3 天），不隨上面的期間切換；更新於 {twTime(gsc.fetchedAt)}。搜尋字詞太冷門的 Google 會隱藏，所以通常只有幾個。搜尋字詞只在後台看。
            </p>
            <Shares label="搜尋字詞（曝光次數）" entries={gsc.analytics.queries.map((q): Entry => [q.key, q.impressions])} />
            <Shares label="被搜尋到的頁面（曝光次數）" entries={gsc.analytics.pages.slice(0, 10).map((q): Entry => [pageTitle(q.key), q.impressions])} />
          </More>
        </Block>
      )}

      {gscIndex && (
        <Block
          id="rep-index"
          title="Google 收錄狀態"
          en="Index coverage"
        >
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
            <Kpi label="已收錄" value={`${gscIndex.index.indexed}／${gscIndex.index.total}`} />
            <Kpi label="還沒收錄" value={N(gscIndex.index.total - gscIndex.index.indexed)} />
            <Kpi label="這次新收錄" value={gscIndex.newlyIndexed.length ? `+${gscIndex.newlyIndexed.length}` : "0"} />
            <Kpi label="收錄率" value={`${Math.round((gscIndex.index.indexed / Math.max(1, gscIndex.index.total)) * 100)}%`} />
          </dl>
          <More what="各狀態頁數、還沒收錄的頁">
            <p className="text-xs text-(--muted) font-light leading-relaxed">{`每週逐網址問 Google（URL Inspection API）；更新於 ${twTime(gscIndex.fetchedAt)}。「已找到 - 尚未建立索引」＝Google 知道這頁但還沒排到去抓，通常等就好；「已檢索 - 尚未建立索引」才是內容太薄或太像別頁，要改。「Google 還不知道」多半是剛上線的新頁，sitemap 會帶它去。`}</p>
            <Shares label="各狀態頁數" entries={Object.entries(gscIndex.index.states).sort((a, b) => b[1] - a[1])} />
            {gscIndex.index.pages.some((p) => !p.indexed) && (
              <div>
                <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">還沒收錄的頁</p>
                <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
                  {gscIndex.index.pages
                    .filter((p) => !p.indexed)
                    .map((p) => (
                      <li key={p.path} className="py-2 flex justify-between gap-3">
                        <span className="font-mono min-w-0 [overflow-wrap:anywhere]">{p.path}</span>
                        <span className="text-(--muted) shrink-0">{p.state}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            {gscIndex.newlyIndexed.length > 0 && (
              <p className="text-xs text-(--muted) font-light leading-relaxed">這次新收錄：{gscIndex.newlyIndexed.join("、")}</p>
            )}
          </More>
        </Block>
      )}

      {feedback.length > 0 && (
        <Block
          id="rep-feedback"
          title="文章回饋"
          en="Was it helpful?"
          note="記事最後「這篇有幫到你嗎？」的累計票數（不分期間、只算真人、不存是誰）；5 票以上比例才有意義。原因列最多人選的那個。"
        >
          {[feedback.slice(0, TOP), feedback.slice(TOP)].map((list, i) => {
            const ul = (
              <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
                {list.map((f) => (
                  <li key={f.slug} className="py-3">
                    <p className="text-(--text) [overflow-wrap:anywhere]">{postTitles.get(f.slug) ?? f.slug}</p>
                    <p className="mt-0.5 font-mono text-xs text-(--muted)">
                      有 {f.yes}・沒有 {f.no}
                      {f.yes + f.no >= 5 ? `・有幫助 ${f.helpfulPct}%` : "・（票數還太少）"}
                      {f.topReason && `・沒有的原因：${REASON_LABEL[f.topReason]}`}
                    </p>
                  </li>
                ))}
              </ul>
            );
            return i === 0 ? <div key="top">{ul}</div> : <Rest key="rest" count={list.length}>{ul}</Rest>;
          })}
        </Block>
      )}

      <Block id="rep-changes" title="網站更新" en="Changes" trend={r.changes.length ? `${r.changes.length} 筆` : null}>
        {r.posts.length > 0 && (
          <ul className="mb-6 space-y-2">
            {r.posts.map((p) => (
              <li key={p.slug} className="text-sm">
                📝{" "}
                <Link href={`/blog/${p.slug}`} className="underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {r.changes.length ? (
          [r.changes.slice(0, TOP), r.changes.slice(TOP)].map((list, i) => {
            const ul = (
              <ul className="border-y border-(--border) divide-y divide-(--border) text-sm font-light">
                {list.map((c) => (
                  <li key={c.sha} className="py-2.5 grid grid-cols-[3rem_1fr] gap-3">
                    <span className="font-mono text-(--muted)">{md(c.date)}</span>
                    {/* overflow-wrap:anywhere：同 /changelog，commit 標題裡的長路徑不換行會把整頁撐寬（2026-12-01） */}
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="text-(--muted)">{c.scope}　</span>
                      {c.text}
                    </span>
                  </li>
                ))}
              </ul>
            );
            return i === 0 ? <div key="top">{ul}</div> : <Rest key="rest" count={list.length}>{ul}</Rest>;
          })
        ) : (
          <Empty>這段期間沒有公開的更新。</Empty>
        )}
      </Block>

      {/* 寄信（2026-12-14 寄信頁併進來，使用者「照建議」）：週報／月報寄到通知信箱的紀錄、下一封什麼時候寄。跟上面選的期間無關 */}
      {mail && (
        <Block id="rep-mail" title="寄信" en="Mail" note="週報、月報寄到通知信箱；跟上面選的日／週／月無關。">
          <AdminTiles items={mail.tiles} />
          {mail.blocks.map((b) =>
            b.kind === "log" ? (
              <div key={b.title} className="-mt-4">
                <h3 className="mb-2 text-sm text-(--text)">{b.title}</h3>
                <LogList rows={b.rows} limit={b.limit} empty={b.empty} />
              </div>
            ) : null,
          )}
        </Block>
      )}
    </>
  );
}

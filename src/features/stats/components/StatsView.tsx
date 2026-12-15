import DotList from "@/shared/ui/DotList";
import { after, connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import VisitorConstellation from "@/features/stats/components/VisitorConstellation";
import BulletList from "@/shared/ui/BulletList";
import { BarChart, Share, ShareList, Tiles } from "@/shared/ui/StatCharts";
import { readCloudflareDays, readCloudflareSummary, refreshCloudflareIfStale } from "@/features/stats/lib/cloudflare-analytics";
import { countryFlag, readCountryCounts, readCrawlers, readRawTraffic, type BotKind } from "@/features/stats/lib/site-stats";
import { lastDays, readDetail } from "@/features/stats/lib/visit-detail";
import { HERO_VARIANTS, VARIANT_NAMES, VARIANT_NAMES_EN, readHeroStats } from "@/features/stats/lib/hero-stats";
import { nf, regionName } from "@/shared/format";
import { pageTitle, pageTitleEn } from "@/features/seo/lib/page-title";
import { Suspense } from "react";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import type { Locale } from "@/shared/i18n/config";

// /stats 跟 /en/stats 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 說明（資料來源、只有彙總數字）見 (zh)/stats/page.tsx 的註解。每次請求現讀資料檔，所以沒有 Markdown 版。
// 英文版：頁面標題、國名、裝置名稱換英文；爬蟲名稱、來源網域、瀏覽器、作業系統本來就是英文。

// 國名用瀏覽器內建的翻譯表（Intl），不用自己維護對照表；Windows 不顯示國旗 emoji 時至少看得懂
const KIND_LABEL: Record<BotKind, string> = { ai: "AI", search: "搜尋引擎", bot: "其他" };
const KIND_LABEL_EN: Record<BotKind, string> = { ai: "AI", search: "Search engine", bot: "Other" };
/** 裝置名稱（visit-detail.ts 存的中文）→ 英文 */
const DEVICE_EN: Record<string, string> = { 桌機: "Desktop", 手機: "Phone", 平板: "Tablet" };

/** 統計資料檔存的分類名是中文「其他」；英文版換成 Other */
const OTHER_EN: Record<string, string> = { 其他: "Other", "(其他)": "(Other)", 其他網站: "Other sites" };
const enKey = (k: string) => OTHER_EN[k] ?? k;
const enEntries = (e: [string, number][]) => e.map(([k, v]) => [enKey(k), v] as [string, number]);

const sorted = (m: Record<string, number> = {}) => Object.entries(m).sort((a, b) => b[1] - a[1]);

async function StatsContent({ locale }: { locale: Locale }) {
  const en = locale === "en";
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  // Cloudflare 一小時最多抓一次：頁面送出之後才抓（after），這次用檔案裡現有的
  after(refreshCloudflareIfStale);
  const cf = readCloudflareSummary();
  const cfDays = readCloudflareDays(30);
  const raw = readRawTraffic();
  const bots = readCrawlers();
  const countries = readCountryCounts();
  const visits = countries.reduce((n, [, c]) => n + c, 0);
  const hasCloudflare = cf && cfDays.some((d) => d.pageViews > 0);

  const hero = readHeroStats();
  const heroTotal = hero ? HERO_VARIANTS.reduce((n, v) => n + (hero.variants[v] ?? 0), 0) : 0;
  const heroFallbacks = hero ? Object.entries(hero.fallbacks).sort((a, b) => b[1] - a[1]) : [];
  const FALLBACK_NAMES: Record<string, string> = en
    ? { slow: "Too slow (below the fps threshold)", init: "Initialization failed", "no-webgpu-backend": "No real WebGPU backend", other: "Other" }
    : { slow: "太慢（低於門檻 fps）", init: "初始化失敗", "no-webgpu-backend": "沒有真的 WebGPU 後端", other: "其他" };

  const detail = readDetail();
  const days30 = detail ? lastDays(detail, 30) : [];
  // 2026-11-30（美編）：還不滿 30 天時從開始記錄那天畫起——原本 11/01–11/11 是一片空白，看起來像前半個月沒人來
  const chartDays = detail ? days30.filter((d) => d.date >= detail.since) : [];
  const fullMonth = chartDays.length === days30.length;
  const sum = (rows: typeof days30, k: "views" | "sessions" | "newVisitors") => rows.reduce((n, r) => n + r[k], 0);
  const today = days30.at(-1);
  const days7 = days30.slice(-7);
  const sessions30 = sum(days30, "sessions");
  const new30 = sum(days30, "newVisitors");
  const allSessions = detail ? Object.values(detail.days).reduce((n, d) => n + d.sessions, 0) : 0;
  const referred = detail ? Object.values(detail.referrers).reduce((n, c) => n + c, 0) : 0;
  const deviceTotal = detail ? Object.values(detail.devices).reduce((n, c) => n + c, 0) : 0;

  return (
    <Shell locale={locale}>
      {detail && today && (
        <>
          <Tiles
            items={[
              [nf.format(today.views), en ? "Views today" : "今天瀏覽"],
              [nf.format(sum(days7, "views")), en ? "Views, last 7 days" : "近 7 天瀏覽"],
              [nf.format(sessions30), en ? "Visits, last 30 days" : "近 30 天造訪"],
              [sessions30 > 0 ? `${Math.round((new30 / sessions30) * 100)}%` : "–", en ? "New visitors" : "新訪客比例"],
            ]}
          />

          <section className="mb-12">
            <SectionHeading en={en ? undefined : "Real visitors"}>{en ? `Real visitors · ${fullMonth ? "last 30 days" : "since recording began"}` : `真人訪客 · ${fullMonth ? "近 30 天" : "開始記錄以來"}`}</SectionHeading>
            <div className="border border-(--border) rounded-sm bg-(--bg) p-4 sm:p-5">
              <BarChart
                label={en ? (fullMonth ? "Real page views per day over the last 30 days" : `Real page views per day since ${detail.since}`) : fullMonth ? "近 30 天每日真人瀏覽" : `${detail.since} 起每日真人瀏覽`}
                bars={chartDays.map((d) => ({ key: d.date, value: d.views, title: en ? `${d.date}: ${d.views} views · ${d.sessions} visits · ${d.newVisitors} new visitors` : `${d.date}：${d.views} 次瀏覽 · ${d.sessions} 次造訪 · ${d.newVisitors} 位新訪客` }))}
                caption={
                  <>
                    <span>{chartDays[0].date}</span>
                    <span>{en ? "Hover a bar to see that day" : "滑鼠移到長條上看當天"}</span>
                    <span>{today.date}</span>
                  </>
                }
              />
            </div>
            <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
              {en
                ? `A view is counted each time a page is looked at; a visit is one browsing session (it ends when the tab is closed); a new visitor is a browser coming for the first time. They only count when the browser actually runs the JavaScript on the page, so crawlers and scanners do not appear here. Recording began on ${detail.since}. Since 12/08 the owner’s own visits are excluded (admin pages, the sign-in page, and requests proven to be the owner’s); earlier numbers are unchanged.`
                : `瀏覽＝每看一頁算一次；造訪＝一次瀏覽工作階段（關掉分頁就結束）；新訪客＝這個瀏覽器第一次來。要瀏覽器真的執行網頁上的 JavaScript 才算，爬蟲跟掃描器不會出現在這裡。${detail.since} 起開始記。12/08 起排除站長自己（後台、登入頁、能證明是站長本人的請求），之前的數字不改。`}
            </p>
          </section>

          {sorted(detail.pages).length > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Top pages"}>{en ? "Top pages" : "熱門頁面"}</SectionHeading>
              <ol className="border-y border-(--border) divide-y divide-(--border)">
                {sorted(detail.pages)
                  .slice(0, 10)
                  .map(([path, count], i) => (
                    <li key={path} className="flex items-baseline gap-3 py-2.5">
                      <span className="w-5 text-xs text-(--muted) font-mono shrink-0">{i + 1}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[15px] sm:text-sm font-light text-(--text) truncate">{en ? enKey(path) === path ? pageTitleEn(path) : enKey(path) : pageTitle(path)}</span>
                        <span className="block text-[11px] text-(--muted) font-mono truncate">{path}</span>
                      </span>
                      <span className="w-14 text-right text-xs text-(--muted) font-mono shrink-0">{nf.format(count)}</span>
                    </li>
                  ))}
              </ol>
            </section>
          )}

          {allSessions > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Referrers"}>{en ? "Where visitors come from" : "從哪裡來"}</SectionHeading>
              <ShareList entries={[[en ? "Direct" : "直接進入", allSessions - referred] as [string, number], ...(en ? enEntries(sorted(detail.referrers).slice(0, 9)) : sorted(detail.referrers).slice(0, 9))]} total={allSessions} />
              <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
                {en ? "Counted by visit: which site the link was clicked on (domain only). \u201cDirect\u201d includes typed URLs, bookmarks, and apps such as LINE and Messenger that send no referrer." : "以造訪計：從哪個網站點連結進來（只記網域）。「直接進入」包含打網址、書籤、LINE／Messenger 這類不帶來源的 App。"}
              </p>
            </section>
          )}

          {deviceTotal > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Devices"}>{en ? "Devices, browsers and operating systems" : "裝置、瀏覽器、作業系統"}</SectionHeading>
              <div className="space-y-8">
                {(
                  [
                    [en ? "Device" : "裝置", en ? sorted(detail.devices).map(([k, v]) => [DEVICE_EN[k] ?? k, v] as [string, number]) : sorted(detail.devices)],
                    [en ? "Browser" : "瀏覽器", en ? enEntries(sorted(detail.browsers).slice(0, 6)) : sorted(detail.browsers).slice(0, 6)],
                    [en ? "Operating system" : "作業系統", en ? enEntries(sorted(detail.os).slice(0, 6)) : sorted(detail.os).slice(0, 6)],
                  ] as [string, [string, number][]][]
                ).map(([label, entries]) => (
                  <div key={label}>
                    <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{label}</p>
                    <ShareList entries={entries} total={deviceTotal} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {detail.hours.some((h) => h > 0) && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "By hour"}>{en ? "When they come (Taiwan time)" : "什麼時候來（台灣時間）"}</SectionHeading>
              <div className="border border-(--border) rounded-sm bg-(--bg) p-4 sm:p-5">
                <BarChart
                  label={en ? "Page views across the 24 hours of the day" : "一天 24 小時的瀏覽分布"}
                  bars={detail.hours.map((v, h) => ({ key: String(h), value: v, title: en ? `${h}:00–${h}:59: ${v} views` : `${h}:00–${h}:59：${v} 次瀏覽` }))}
                  caption={
                    <>
                      <span>{en ? "0:00" : "0 點"}</span>
                      <span>{en ? "12:00" : "12 點"}</span>
                      <span>{en ? "23:00" : "23 點"}</span>
                    </>
                  }
                />
              </div>
            </section>
          )}
        </>
      )}

      {countries.length > 0 && (
        <section className="mb-12">
          <SectionHeading en={en ? undefined : "Visitors by country"}>{en ? "Real visitors come from" : "真人訪客來自"}</SectionHeading>
          <VisitorConstellation countries={countries} locale={locale} />
          <ul className="flex flex-wrap gap-2">
            {countries.map(([code, count]) => (
              <li key={code} className="flex items-center gap-2 border border-(--border) rounded-sm px-3 py-1.5 text-sm">
                <span aria-hidden>{countryFlag(code)}</span>
                <span className="text-xs text-(--text) font-light">{regionName(code, locale)}</span>
                <span className="font-mono text-xs text-(--muted)">{nf.format(count)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
            {en ? `${nf.format(visits)} views in all. The country is determined by Cloudflare from the connection; only the country code and a count are stored.` : `共 ${nf.format(visits)} 次瀏覽。國家是 Cloudflare 依連線判斷的，只存國碼跟次數。`}
          </p>
        </section>
      )}

      {hero && heroTotal > 0 && (
        <section className="mb-12">
          <SectionHeading en={en ? undefined : "Hero background"}>{en ? "Which version of the home page 3D background was served" : "首頁 3D 背景拿到哪一版"}</SectionHeading>
          <ShareList entries={HERO_VARIANTS.map((v) => [(en ? VARIANT_NAMES_EN : VARIANT_NAMES)[v], hero.variants[v] ?? 0] as [string, number])} total={heroTotal} />
          {heroFallbacks.length > 0 && (
            <>
              <p className="text-[11px] text-(--muted) font-mono tracking-wide mt-6 mb-1">{en ? "Why the WebGPU version fell back to WebGL" : "WebGPU 版退回 WebGL 的原因"}</p>
              <ShareList entries={heroFallbacks.map(([k, n]) => [FALLBACK_NAMES[k] ?? k, n] as [string, number])} total={heroFallbacks.reduce((n, [, c]) => n + c, 0)} />
            </>
          )}
          <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
            {en ? `${nf.format(heroTotal)} tabs since ${hero.since}. Each tab is recorded once, with only the version and a count stored; the WebGPU version is currently used only when the URL has ?hero=webgpu added.` : `${hero.since} 起共 ${nf.format(heroTotal)} 個分頁。每個分頁只記一次，只存版本跟次數；WebGPU 版目前要網址加 ?hero=webgpu 才會用。`}
          </p>
        </section>
      )}

      {hasCloudflare && (
        <section className="mb-12">
          <SectionHeading en={en ? undefined : "Cloudflare"}>{en ? "Cloudflare · bots included" : "Cloudflare · 含機器人"}</SectionHeading>
          <Tiles
            items={[
              [nf.format(cf.last30.uniques), en ? "Visitors, last 30 days" : "近 30 天訪客"],
              [nf.format(cf.last30.pageViews), en ? "Views, last 30 days" : "近 30 天瀏覽"],
              [nf.format(cf.total.pageViews), en ? "Total views" : "累計瀏覽"],
              [cf.since, en ? "Counting since" : "開始統計"],
            ]}
          />
          <div className="border border-(--border) rounded-sm bg-(--bg) p-4 sm:p-5 -mt-8">
            <BarChart
              label={en ? "Cloudflare page views per day over the last 30 days" : "Cloudflare 近 30 天每日頁面瀏覽"}
              bars={cfDays.map((d) => ({ key: d.date, value: d.pageViews, title: en ? `${d.date}: ${d.pageViews} views · ${d.uniques} visitors` : `${d.date}：${d.pageViews} 次瀏覽 · ${d.uniques} 訪客` }))}
              caption={
                <>
                  <span>{cfDays[0].date}</span>
                  <span>{en ? `Peak ${nf.format(Math.max(...cfDays.map((d) => d.pageViews)))} / day` : `最高 ${nf.format(Math.max(...cfDays.map((d) => d.pageViews)))} 次／天`}</span>
                  <span>{cfDays.at(-1)!.date}</span>
                </>
              }
            />
          </div>
          <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
            {en ? "All traffic passing through Cloudflare, including requests answered from cache that never reached the desktop. A visitor is a unique IP for that day, bots included. Updated hourly." : "所有經過 Cloudflare 的流量，包含快取直接回應、沒到桌機的請求。訪客＝當天不重複 IP，含機器人。每小時更新。"}
          </p>
        </section>
      )}

      {raw && raw.total > 0 && (
        <section className="mb-12">
          <SectionHeading en={en ? undefined : "Requests reaching the server"}>{en ? "Requests reaching the server" : "到達主機的請求"}</SectionHeading>
          <ul className="border-y border-(--border) divide-y divide-(--border)">
            <Share label={en ? "Browsers" : "瀏覽器"} value={raw.browser} total={raw.total} />
            <Share label={en ? "AI crawlers" : "AI 爬蟲"} value={raw.ai} total={raw.total} />
            <Share label={en ? "Search engines" : "搜尋引擎"} value={raw.search} total={raw.total} />
            <Share label={en ? "Other bots" : "其他機器人"} value={raw.bot} total={raw.total} />
          </ul>
          <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
            {en
              ? `Since ${raw.since}, page requests received by Node.js on the desktop (${nf.format(raw.total)} in all), classified by User-Agent. Since 11/09 Cloudflare caches static pages, and requests that hit the cache never reach the desktop, so only part of them is counted here.`
              : `${raw.since} 起，桌機上的 Node.js 收到的頁面請求（共 ${nf.format(raw.total)} 次），依 User-Agent 分類。11/09 起 Cloudflare 快取靜態頁，命中快取的請求不會到桌機，所以這裡只數得到一部分。`}
          </p>

          {bots.length > 0 && (
            <>
              <SectionHeading en={en ? undefined : "Crawlers"} className="mt-10 mb-4">
                {en ? "Crawler ranking" : "爬蟲排行"}
              </SectionHeading>
              <ol className="border-y border-(--border) divide-y divide-(--border)">
                {bots.slice(0, 10).map((b, i) => (
                  <li key={b.name} className="flex items-baseline gap-3 py-2.5">
                    <span className="w-5 text-xs text-(--muted) font-mono">{i + 1}</span>
                    <span className="flex-1 text-[15px] sm:text-sm font-light text-(--text) font-mono">{b.name}</span>
                    <span className={`text-[11px] font-mono px-1.5 rounded-sm ${b.kind === "ai" ? "text-(--accent) bg-(--accent-lt)" : "text-(--muted)"}`}>
                      {(en ? KIND_LABEL_EN : KIND_LABEL)[b.kind]}
                    </span>
                    <span className="w-14 text-right text-xs text-(--muted) font-mono">{nf.format(b.count)}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}

      <section className="mb-4">
        <SectionHeading en={en ? undefined : "How it's counted"}>{en ? "The different numbers, and how each is counted" : "幾種數字，各自怎麼算"}</SectionHeading>
        <BulletList
          items={
            en
              ? [
                  "Real visitors: reported only when the browser runs the JavaScript on the page, so it is closest to real people. A new visitor relies on the browser remembering by itself whether it has been here; it is not a cookie and no ID is sent",
                  "Cloudflare: all traffic passing through Cloudflare, closest to \u201chow many requests\u201d, but bots are in there too",
                  "Requests reaching the server: page requests received by the desktop, where AI crawlers, search engines and scanners show up; with caching, only those that missed the cache remain",
                  "It is normal for the different numbers not to match: they count different things",
                ]
              : [
                  "真人訪客：瀏覽器執行網頁上的 JavaScript 才回報，最接近真人。新訪客靠瀏覽器自己記「來過沒」，不是 cookie、也不會送出任何 ID",
                  "Cloudflare：所有經過 Cloudflare 的流量，最接近「有多少請求」，但機器人也在裡面",
                  "到達主機的請求：桌機收到的頁面請求，看得到 AI 爬蟲、搜尋引擎、掃描器；有快取之後只剩沒命中的",
                  "幾種數字對不起來是正常的：算的東西本來就不一樣",
                ]
          }
        />
      </section>

    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components，TODO C13）
function Shell({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="Analytics"
      title={en ? "Analytics" : <DotList items={["訪客分析", "Analytics"]} />}
      intro={en ? "The real visitors of this site: how many each day, which pages they read and where they come from. Aggregate numbers only: no IP addresses, no full URLs, no cookies." : "這個網站的真人訪客：每天多少人、看哪些頁、從哪裡來。只有彙總數字，不記 IP、不記完整網址、不用 cookie。"}
    >
      {children}
    </PageShell>
  );
}

export default function StatsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <LoadingBlock label={locale === "en" ? "Loading visitor statistics…" : "讀取訪客統計中…"} minHeight={1400} />
        </Shell>
      }
    >
      <StatsContent locale={locale} />
    </Suspense>
  );
}

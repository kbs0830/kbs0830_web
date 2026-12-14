// 首頁 Hero 的即時證據列（2026-12-08 首頁大改版第二輪；資料在 features/home/lib/home-evidence.ts）。Server Component。
//   ● 稼働中 · 上次部署 12 分鐘前　　雷達 今天收到 104 架　　製作 15 作品 · 36 工具 · 99 篇
// 平板以上（md，≥ 768px）顯示、手機（< 640px）不放（使用者決定）。一行不換行、固定一行高：
//   lg（≥ 1024px）三格全放（英文最長約 760px）；md（768～1023px，內容寬最窄 720px）放不下三格，只留前兩格（稼働中、雷達）——
//   「製作 N 作品・N 工具・N 篇」是靜態數字，下面 01 Work／03 Tools 區塊跟導覽列本來就看得到，砍它不損失即時證據。
//   （2026-12-08 平板評估：原本 lg 以上才有，平板第一屏少了一整列）
//   2026-12-14：「製作 N 作品・N 工具・N 篇」整格拿掉（lg 以上搬到第一屏底部的入口列 HeroEntries），證據列只剩即時的兩格
// 不跳版（CLS 0）：外框、淡入動畫、作品／工具／文章數都在靜態外殼裡；前兩格包在 <Suspense> 裡，fallback 是同一個排版、數字畫「—」，
// 整列固定一行高（h-6），數字長短不影響高度。淡入（.enter-up）放在 Suspense 外面那層：放裡面的話，內容進來時會重新淡入一次（閃一下）。
//
// ⚠️ 前兩格用 "use cache"＋cacheLife("minutes")，不用 await connection()（2026-12-08 實測）：
//   connection() 讓首頁從 ○ 靜態變成 ◐ 外殼＋串流，Next 會把整頁的 RSC 資料送兩次（預渲染一份、續傳一份），
//   首頁 HTML 從約 539 KB 變 760 KB（+40%），而且手機（看不到證據列）也要付。/radar 也是同樣兩份（233＋201 KB）。
//   cacheLife("minutes")（stale 5 分、revalidate 1 分）不在「短於 5 分鐘就挖洞」的門檻內，會被預渲染進靜態頁、背景每分鐘重新產生 →
//   首頁維持 ○，數字最多晚幾分鐘。「N 分鐘前」交給瀏覽器重算（HeroAgo），網站閒置很久後第一個訪客也不會看到過時的「3 分鐘前」。
import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { cacheLife } from "next/cache";
import type { Route } from "next";
import { heroEntries, loadEvidenceLive, type EvidenceLive } from "@/features/home/lib/home-evidence";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";
import { agoText, nf } from "@/shared/format";
import HeroAgo from "@/features/home/components/HeroAgo";

// 連結：上下各擴 8px，點擊範圍 36px（版面高度不變）
const linkClass = "inline-flex items-center py-2 -my-2 hover:text-(--accent) transition-colors";
const keyClass = "text-(--text)";

type Words = {
  live: string;
  /** 「上次部署 」＋N 分鐘前 */
  deployed: string;
  radar: string;
  radarToday: (n: string) => string;
  radarOff: string;
  statusHref: Route;
  radarHref: Route;
};

const WORDS: Record<Locale, Words> = {
  "zh-Hant": { live: "稼働中", deployed: "上次部署 ", radar: "雷達", radarToday: (n) => `今天收到 ${n} 架`, radarOff: "暫時離線", statusHref: "/status", radarHref: "/radar" },
  en: { live: "Live", deployed: "deployed ", radar: "Radar", radarToday: (n) => `${n} aircraft today`, radarOff: "offline for now", statusHref: "/en/status", radarHref: "/en/radar" },
  // 日文の稼働状況・レーダーのページはまだないので英語版へ
  ja: { live: "稼働中", deployed: "最終デプロイ ", radar: "レーダー", radarToday: (n) => `今日 ${n} 機`, radarOff: "一時オフライン", statusHref: "/en/status", radarHref: "/en/radar" },
};

/** 前兩格（稼働中、雷達）。live 是 null＝還在串流（fallback），數字畫「—」 */
function LiveCells({ locale, live }: { locale: Locale; live: EvidenceLive | null }) {
  const w = WORDS[locale];
  // 部署 log 讀不到（測試站、新機器）就只寫「稼働中」
  const at = live?.deployedAt ?? null;
  const deployed = at !== null && live ? <HeroAgo at={at} locale={locale} initial={agoText(live.now - at, locale)} /> : live ? null : "—";
  const radar = live ? (live.radarToday != null ? w.radarToday(nf.format(live.radarToday)) : w.radarOff) : w.radarToday("—");
  return (
    <>
      <Link href={w.statusHref} data-track="hero-proof-status" className={`${linkClass} gap-2`}>
        <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-(--accent)" />
        <span className={keyClass}>{w.live}</span>
        {deployed && (
          <span>
            · {w.deployed}
            {deployed}
          </span>
        )}
      </Link>
      <Link href={w.radarHref} data-track="hero-proof-radar" className={`${linkClass} gap-2`}>
        <span className={keyClass}>{w.radar}</span>
        <span>{radar}</span>
      </Link>
    </>
  );
}

// 讀不到的來源回 null（＝「沒有資料」的正常狀態，例如測試站沒有部署 log），不丟例外：快取最多 1 分鐘就重算，
// 丟例外的話預渲染（next build）會整個失敗
async function LiveCellsCached({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("minutes");
  return <LiveCells locale={locale} live={loadEvidenceLive()} />;
}

export default function HeroEvidence({ locale, style }: { locale: Locale; style?: CSSProperties }) {
  const label = locale === "en" ? "Live proof" : locale === "ja" ? "稼働状況" : "即時狀態";
  return (
    <div
      role="group"
      aria-label={label}
      className="enter-up hidden md:flex xl:hidden flex-nowrap items-center h-6 w-fit max-w-full gap-x-9 mt-10 pt-5 box-content border-t border-(--border) whitespace-nowrap font-mono text-xs tracking-[0.08em] text-(--muted)"
      style={style}
    >
      <Suspense fallback={<LiveCells locale={locale} live={null} />}>
        <LiveCellsCached locale={locale} />
      </Suspense>
    </div>
  );
}

// ── xl（≥1280）以上：Hero 右欄的「即時狀態」面板（2026-12-10 桌機改版，使用者選三家討論的方向 B）──
// 同一份資料（loadEvidenceLive），改成直排＋大數字；2026-12-14 起只放即時的兩格（作品／工具／文章數搬到入口列）：2K 上那一行 12px 的證據列像註腳，撐不起右半邊。
// 證據列（md～xl）跟面板同時在 HTML 裡、用斷點切換；display:none 的那份不進無障礙樹，連結不會重複被念。
// 天氣不放這裡：xl 以上天氣在 Hero 左下角（四角框架，HeroSky）。
// 2026-12-14 滿版第一屏：面板跟著名字放大一級（3xl 寬 36rem（填滿右欄）、雷達數字 3.25rem、作品數 2.25rem），在 2560 上跟 160px 的名字份量相當。
type PanelWords = { title: string; radarTotal: string; radarToday: string; unit: string; since: (md: string) => string };
const PANEL: Record<Locale, PanelWords> = {
  "zh-Hant": { title: "即時狀態 · Live", radarTotal: "累積收到", radarToday: "今天收到", unit: "架", since: (md) => `自 ${md}` },
  en: { title: "Live status", radarTotal: "Total", radarToday: "Today", unit: "aircraft", since: (md) => `since ${md}` },
  ja: { title: "稼働状況 · Live", radarTotal: "累計", radarToday: "今日", unit: "機", since: (md) => `${md}〜` },
};

const panelRow = "py-4 3xl:py-5 border-t border-(--border)";
const panelLink = "hover:text-(--accent) transition-colors";

/** 面板上半（稼働中、雷達）。live 是 null＝串流中，數字畫「—」，版面高度跟有資料時一樣 */
function PanelLive({ locale, live }: { locale: Locale; live: EvidenceLive | null }) {
  const w = WORDS[locale];
  const p = PANEL[locale];
  const at = live?.deployedAt ?? null;
  const deployed = at !== null && live ? <HeroAgo at={at} locale={locale} initial={agoText(live.now - at, locale)} /> : live ? null : "—";
  const radar = live ? (live.radarToday != null ? nf.format(live.radarToday) : null) : "—";
  // 累積：串流中畫「—」（跟有資料時同高同寬）；讀不到累積（null）就只剩「今天收到」一欄
  const total = live ? (live.radarTotal != null ? nf.format(live.radarTotal) : null) : "—";
  const since = live?.radarSince ? p.since(`${Number(live.radarSince.slice(5, 7))}/${Number(live.radarSince.slice(8, 10))}`) : null;
  const num = "font-mono font-light text-[2.125rem] xl:text-[2.5rem] 3xl:text-[3.25rem] leading-none tracking-tight text-(--text)";
  return (
    <>
      <Link href={w.statusHref} data-track="hero-proof-status" className={`${panelRow} ${panelLink} flex items-center gap-2.5`}>
        <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-(--accent)" />
        <span className={keyClass}>{w.live}</span>
        {deployed && (
          <span className="ml-auto">
            {w.deployed}
            {deployed}
          </span>
        )}
      </Link>
      <Link href={w.radarHref} data-track="hero-proof-radar" className={`${panelRow} ${panelLink} block`}>
        {radar !== null ? (
          <span className={`grid ${total !== null ? "grid-cols-2 gap-x-5" : "grid-cols-1"} items-end`}>
            {total !== null && (
              <span className="block min-w-0" data-radar-total={live?.radarTotal ?? undefined}>
                <span className="mb-2.5 flex items-baseline gap-x-2 whitespace-nowrap">
                  {p.radarTotal}
                  {since && <span className="text-[0.6875rem] 3xl:text-xs opacity-80">{since}</span>}
                </span>
                <span className="block whitespace-nowrap">
                  <span className={num}>{total}</span>
                  <span className="ml-1.5">{p.unit}</span>
                </span>
              </span>
            )}
            <span className="block min-w-0">
              <span className="mb-2.5 block whitespace-nowrap">{p.radarToday}</span>
              <span className="block whitespace-nowrap">
                <span className={num}>{radar}</span>
                <span className="ml-1.5">{p.unit}</span>
              </span>
            </span>
          </span>
        ) : (
          <>
            <span className="block mb-2.5">{p.radarToday}</span>
            <span className="block leading-[2.125rem] xl:leading-[2.5rem] 3xl:leading-[3.25rem]">{w.radarOff}</span>
          </>
        )}
      </Link>
    </>
  );
}

async function PanelLiveCached({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("minutes");
  return <PanelLive locale={locale} live={loadEvidenceLive()} />;
}

export function HeroLivePanel({ locale, style }: { locale: Locale; style?: CSSProperties }) {
  return (
    <div
      role="group"
      aria-label={PANEL[locale].title}
      data-hero-panel
      // 頂緣對齊 h1 頂緣（地點小標 16px＋mb-6；3xl 20px＋mb-8），月亮在上方不會壓到
      className="enter-up hidden xl:flex flex-col xl:col-start-2 xl:row-start-1 xl:row-span-2 justify-self-end w-full max-w-[28rem] 3xl:max-w-[36rem] mt-12 3xl:mt-15 px-7 pt-7 pb-3 3xl:px-10 3xl:pt-10 3xl:pb-6 border border-(--border) rounded-sm bg-(--bg)/55 backdrop-blur-sm text-[0.8125rem] 3xl:text-[0.9375rem] font-light text-(--muted)"
      style={style}
    >
      <p aria-hidden className="mb-4 3xl:mb-5 font-mono text-[0.75rem] 3xl:text-[0.8125rem] tracking-[0.25em] uppercase">
        {PANEL[locale].title}
      </p>
      <Suspense fallback={<PanelLive locale={locale} live={null} />}>
        <PanelLiveCached locale={locale} />
      </Suspense>
    </div>
  );
}

// ── lg（≥1024）以上：第一屏底部的 6 格入口列（2026-12-14 八方討論共識 2，「站的招牌」）──
// 製作物 15／旅行工具 52／記事 131／雷達 Live／問 AI／API·MCP，每格直接連到該頁。數字是 build 時的靜態值（heroEntries），
// 不即時抓：即時數字只留右欄狀態卡。原本狀態卡跟證據列裡的「製作 15 作品・52 工具・131 篇」搬到這裡（同一個畫面不重複寫兩次）。
// 每格自己畫上緣細線，hover 時線跟數字換強調色（不上浮、不加陰影：設計系統「不跳不彈」）。手機、平板不顯示
const entryLabel: Record<Locale, string> = { "zh-Hant": "網站入口", en: "Explore the site", ja: "サイトの入口" };

export function HeroEntries({ locale, style }: { locale: Locale; style?: CSSProperties }) {
  const entries = heroEntries(locale);
  return (
    <nav aria-label={entryLabel[locale]} data-hero-entries className={`enter-up hidden lg:block relative z-10 w-full ${HOME_WIDTH} mx-auto px-6 pb-24 3xl:pb-28`} style={style}>
      <ul className="grid grid-cols-6 gap-x-6 3xl:gap-x-8">
        {entries.map((e) => (
          <li key={e.key} className="flex">
            <Link
              href={e.href}
              hrefLang={e.hrefLang}
              data-track={`hero-entry-${e.key}`}
              className="group flex-1 flex flex-col gap-2.5 pt-4 3xl:pt-5 pb-1 border-t border-(--border) hover:border-(--accent) transition-colors"
            >
              <span className="text-xs font-light text-(--muted) tracking-wide whitespace-nowrap">{e.label}</span>
              <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                {e.live && <span aria-hidden className="self-center size-1.5 rounded-full bg-(--accent)" />}
                <span className="font-mono font-light text-2xl 3xl:text-[1.75rem] leading-none tracking-tight text-(--text) group-hover:text-(--accent) transition-colors">{e.value}</span>
                {e.unit && <span className="text-xs font-light text-(--muted)">{e.unit}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}


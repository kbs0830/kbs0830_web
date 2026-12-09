// 首頁 Hero 的即時證據列（2026-12-08 首頁大改版第二輪；資料在 features/home/lib/home-evidence.ts）。Server Component。
//   ● 稼働中 · 上次部署 12 分鐘前　　雷達 今天收到 104 架　　製作 15 作品 · 36 工具 · 99 篇
// 平板以上（md，≥ 768px）顯示、手機（< 640px）不放（使用者決定）。一行不換行、固定一行高：
//   lg（≥ 1024px）三格全放（英文最長約 760px）；md（768～1023px，內容寬最窄 720px）放不下三格，只留前兩格（稼働中、雷達）——
//   「製作 N 作品・N 工具・N 篇」是靜態數字，下面 01 Work／03 Tools 區塊跟導覽列本來就看得到，砍它不損失即時證據。
//   （2026-12-08 平板評估：原本 lg 以上才有，平板第一屏少了一整列）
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
import { evidenceCounts, loadEvidenceLive, type EvidenceLive } from "@/features/home/lib/home-evidence";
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
  made: string;
  statusHref: Route;
  radarHref: Route;
};

const WORDS: Record<Locale, Words> = {
  "zh-Hant": { live: "稼働中", deployed: "上次部署 ", radar: "雷達", radarToday: (n) => `今天收到 ${n} 架`, radarOff: "暫時離線", made: "製作", statusHref: "/status", radarHref: "/radar" },
  en: { live: "Live", deployed: "deployed ", radar: "Radar", radarToday: (n) => `${n} aircraft today`, radarOff: "offline for now", made: "Built", statusHref: "/en/status", radarHref: "/en/radar" },
  // 日文の稼働状況・レーダーのページはまだないので英語版へ
  ja: { live: "稼働中", deployed: "最終デプロイ ", radar: "レーダー", radarToday: (n) => `今日 ${n} 機`, radarOff: "一時オフライン", made: "製作", statusHref: "/en/status", radarHref: "/en/radar" },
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
  const w = WORDS[locale];
  const counts = evidenceCounts(locale);
  const label = locale === "en" ? "Live proof" : locale === "ja" ? "稼働状況" : "即時狀態";
  return (
    <div
      role="group"
      aria-label={label}
      className="enter-up hidden md:flex flex-nowrap items-center h-6 w-fit max-w-full gap-x-9 mt-10 pt-5 box-content border-t border-(--border) whitespace-nowrap font-mono text-xs tracking-[0.08em] text-(--muted)"
      style={style}
    >
      <Suspense fallback={<LiveCells locale={locale} live={null} />}>
        <LiveCellsCached locale={locale} />
      </Suspense>
      <span className="max-lg:hidden inline-flex items-center gap-2">
        <span className={keyClass}>{w.made}</span>
        {counts.map((c, i) => (
          <span key={c.track} className="inline-flex items-center gap-2">
            {i > 0 && <span aria-hidden>·</span>}
            <Link href={c.href} data-track={c.track} className={linkClass}>
              {nf.format(c.n)} {c.label}
            </Link>
          </span>
        ))}
      </span>
    </div>
  );
}

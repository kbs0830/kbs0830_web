"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useJson, useMediaQuery } from "@/shared/client/hooks";
import { useLastGood } from "@/features/home/lib/use-last-good";
import HomeMarket from "@/features/home/components/HomeMarket";
import { nf, twClock } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";
import { GITHUB_URL, SITE_URL } from "@/shared/site/site";
import Eyebrow from "@/shared/ui/Eyebrow";
import Mascot from "@/shared/ui/Mascot";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import ColophonDiagram from "@/features/ops/components/ColophonDiagram";
import ContribHeatmap from "@/features/home/components/ContribHeatmap";
import HeroAgo from "@/features/home/components/HeroAgo";
import type { HomeLiveData } from "@/features/home/lib/home-live";

// 首頁桌機「02 Live · 仕組み」的內容（2026-12-14 八方討論共識 3）。只在 lg 以上由 HomeLive.tsx lazy 載入。
//   - 上排 4 格即時（最多 4 格）：雷達今日／累計＋24 小時長條、本站可用率＋最近部署、日幣最佳現金匯率、GitHub 熱圖。每格整格可點、固定高度
//   - 下排仕組み：左邊一行可複製的 curl＋/api/v1 真的回應、「問 AI」輸入框＋3 個預設問題（Enter 跳 /ask，首頁不送 /api/chat：GPU 同時只收 2 個）；
//     右邊 /colophon 那張架構圖（同一個元件 ColophonDiagram，方塊連到 /colophon#…）
//   - 資料：/api/home-live，3 分鐘重抓一次（背景分頁不抓）。抓不到就顯示上次的值（localStorage）＋「更新於」，不用 --warn
//   - 圖（雷達長條、熱圖）xl 以上才畫；lg～xl 只有數字
//   - 不放技術名詞牆、徽章、雷達地圖或位置；只用唯一強調色＋細線
// 英文版（/en）每個字都在 T.en，沒有漢字（e2e/i18n.spec.ts）

const T = {
  "zh-Hant": {
    eyebrow: "02 — Live · 仕組み",
    title: "網站現在 · Live",
    lead: "這個網站自己的數字，每 3 分鐘更新；下面是它怎麼跑起來的。",
    radar: "自家雷達 · 今天",
    radarUnit: "架",
    radarTotal: (n: string, since: string) => `累計 ${n} 架次 · ${since} 起`,
    radarHours: "近 7 天每小時（同時最多幾架的平均）",
    offline: "離線中",
    status: "本站 · 近 30 天可用率",
    deployed: "上次部署",
    seconds: (s: number) => `花 ${s} 秒`,
    jpy: "日幣 · 最便宜的現金賣出",
    jpyPer: (bank: string, yen: string) => `${bank} · 一萬台幣 ≈ ${yen} 円`,
    github: "GitHub · 過去一年",
    contribUnit: "次貢獻",
    updated: (t: string) => `更新於 ${t}`,
    none: "暫時沒有資料",
    api: "公開 API",
    apiNote: "不用金鑰，直接打得到。這是它剛剛回的：",
    apiDocs: "API 文件 →",
    ask: "問 AI",
    askNote: "跑在站長家桌機上的小模型，只根據站上的作品與文章回答。按 Enter 會到「問我」頁。",
    askPlaceholder: "例：這個網站是怎麼架起來的？",
    askGo: "問",
    presets: ["做過哪些專案？", "這個網站是怎麼架起來的？", "會 YOLO 嗎？"],
    copy: "複製",
    copied: "已複製",
    how: "怎麼跑起來的",
    howLink: "看每個方塊的說明 →",
  },
  en: {
    eyebrow: "02 — Live · How it works",
    title: "Live",
    lead: "This site's own numbers, refreshed every 3 minutes, and how it all runs underneath.",
    radar: "Home radar · today",
    radarUnit: "aircraft",
    radarTotal: (n: string, since: string) => `${n} aircraft logged since ${since}`,
    radarHours: "Past 7 days, by hour (average peak)",
    offline: "offline",
    status: "This site · uptime, 30 days",
    deployed: "Last deploy",
    seconds: (s: number) => `took ${s}s`,
    jpy: "Yen · best cash rate",
    jpyPer: (bank: string, yen: string) => `${bank} · NT$10,000 ≈ ¥${yen}`,
    github: "GitHub · past year",
    contribUnit: "contributions",
    updated: (t: string) => `Updated ${t}`,
    none: "No data right now",
    api: "Public API",
    apiNote: "No key needed. Here is what it just returned:",
    apiDocs: "API docs →",
    ask: "Ask the AI",
    askNote: "A small model on a desktop at home, answering only from the projects and posts on this site. Press Enter to open the Ask page.",
    askPlaceholder: "e.g. How is this website built?",
    askGo: "Ask",
    presets: ["What projects has he built?", "How is this website built?", "Does he know YOLO?"],
    copy: "Copy",
    copied: "Copied",
    how: "How it runs",
    howLink: "What each box does →",
  },
} as const;

// 英文頁的銀行名（API 給的是中文名）
const BANK_EN: Record<string, string> = { 臺灣銀行: "Bank of Taiwan", 台灣銀行: "Bank of Taiwan", 玉山銀行: "E.SUN Bank", 兆豐銀行: "Mega Bank", 永豐銀行: "SinoPac", 華南銀行: "Hua Nan Bank" };

const isLive = (x: unknown): x is HomeLiveData => typeof x === "object" && x !== null && typeof (x as HomeLiveData).at === "number";

const REFRESH_MS = 180_000; // 外部資料約 3 分鐘一次就好（使用者：不要頻繁到像在攻擊對方）

const card = "relative flex flex-col h-full p-5 3xl:p-6 border border-(--border) rounded-sm bg-(--bg) hover:border-(--accent) transition-colors";
const label = "text-xs font-light text-(--muted) tracking-wide";
const big = "font-mono font-light text-[2.25rem] leading-none tracking-tight text-(--text)";
const sub = "text-xs font-light text-(--muted) leading-relaxed";

const CURL = `curl ${SITE_URL}/api/v1`;

/** curl 那行的「複製」：一直看得到（文章程式碼區塊的 CopyCodeButton 是滑過才出現，這裡就一行，直接給） */
function CopyCurl({ t }: { t: { copy: string; copied: string } }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <button
      type="button"
      data-track="live-curl-copy"
      onClick={() => void navigator.clipboard.writeText(CURL).then(() => setDone(true), () => {})}
      className="shrink-0 min-h-9 px-3 font-mono text-[0.75rem] text-(--muted) hover:text-(--accent) transition-colors"
    >
      <span aria-live="polite">{done ? t.copied : t.copy}</span>
    </button>
  );
}

/** 每格最下面的「更新於 HH:MM」 */
function Updated({ at, text }: { at: number; text: (t: string) => string }) {
  return <span className="mt-auto pt-3 font-mono text-[0.75rem] text-(--muted)">{text(twClock(at))}</span>;
}

/** 整格可點：外層就是連結（雷達、可用率、日幣） */
function CardLink({ href, track, external, children }: { href: string; track: string; external?: boolean; children: ReactNode }) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" data-track={track} className={`group ${card}`}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href as Route} data-track={track} className={`group ${card}`}>
      {children}
    </Link>
  );
}

function HourBars({ hours }: { hours: (number | null)[] }) {
  const max = Math.max(1, ...hours.map((h) => h ?? 0));
  return (
    <span aria-hidden className="flex items-end gap-px h-10 mt-4">
      {hours.map((h, i) => (
        <span key={i} className={h === null ? "flex-1 h-px bg-(--border)" : "flex-1 bg-(--accent) opacity-70 group-hover:opacity-100 transition-opacity"} style={h === null ? undefined : { height: `${Math.max(4, (h / max) * 100)}%` }} />
      ))}
    </span>
  );
}

export default function HomeLivePanel({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const t = T[en ? "en" : "zh-Hant"];
  const xl = useMediaQuery("(width >= 80rem)") ?? false;
  const router = useRouter();
  const pre = en ? "/en" : "";

  // 3 分鐘重抓（背景分頁不抓）；抓不到就用上一次成功的（localStorage）＋「更新於」
  const d = useLastGood(`/api/home-live?lang=${en ? "en" : "zh"}`, `home-live:${en ? "en" : "zh"}`, isLive, REFRESH_MS);

  // /api/v1 入口真的回應（英文、沒有漢字，中英文頁都用這支）
  const api = useJson<Record<string, unknown>>("/api/v1");
  const apiText = api && api !== "error" ? JSON.stringify(api, null, 2).split("\n").slice(0, 12).join("\n") + "\n  …" : "";

  const [q, setQ] = useState("");
  const askHref = (text: string): Route => (text ? `${pre}/ask?q=${encodeURIComponent(text)}` : `${pre}/ask`) as Route;

  const radar = d?.radar;
  const status = d?.status;
  const jpy = d?.jpy;
  const contribTotal = d?.contrib ? d.contrib.reduce((n, x) => n + x.count, 0) : null;

  return (
    <div className={`${HOME_WIDTH} mx-auto px-6 pt-10 sm:pt-16 3xl:pt-8 pb-16 h-full flex flex-col`}>
      <Eyebrow className="mb-4">{t.eyebrow}</Eyebrow>
      <h2 id="home-live" className="text-3xl sm:text-4xl 3xl:text-5xl font-light text-(--text) font-serif sm:mb-3">
        {t.title}
      </h2>
      <p className="text-sm 3xl:text-[0.9375rem] font-light text-(--muted)">{t.lead}</p>

      {/* 上排：4 格即時（GitHub 熱圖佔兩欄） */}
      <div className="relative grid grid-cols-5 gap-6 h-[13.5rem] mt-8 3xl:mt-10">
        {/* 吉祥物ピコ（2026-12-16 使用者：「讓ピコ在首頁也出現」）：站在最右格的上緣，絕對定位不佔版面（這區固定高、不跳版）。
            表情跟網站狀態連動：/api/home-live 的 status.trouble（上次部署失敗／退回、今天有中斷）＝出事臉，其他（含還沒抓到）＝平常臉 */}
        <Mascot mood={status?.trouble ? "worried" : "idle"} size={56} className="pointer-events-none absolute right-5 bottom-full w-14 3xl:w-16" />
        <CardLink href={`${pre}/radar`} track="live-radar">
          <span className={label}>{t.radar}</span>
          {radar ? (
            <>
              <span className="flex items-baseline gap-2 mt-3">
                {/* 離線時今天已經收到的架數照樣算數，旁邊多寫「離線中」 */}
                <span className={big}>{nf.format(radar.today)}</span>
                <span className={sub}>
                  {t.radarUnit}
                  {!radar.online && ` · ${t.offline}`}
                </span>
              </span>
              <span className={`${sub} mt-1.5`}>{t.radarTotal(nf.format(radar.total), radar.since.replaceAll("-", "/"))}</span>
              {xl && <HourBars hours={radar.hours} />}
            </>
          ) : (
            <span className={`${sub} mt-3`}>{t.none}</span>
          )}
          {d && <Updated at={d.at} text={t.updated} />}
        </CardLink>

        <CardLink href={`${pre}/status`} track="live-status">
          <span className={label}>{t.status}</span>
          {status ? (
            <>
              <span className={`${big} mt-3`}>{status.uptime30 === null ? "—" : `${(status.uptime30 * 100).toFixed(2)}%`}</span>
              {status.deployedAt !== null && (
                <span className={`${sub} mt-3`}>
                  {t.deployed} <HeroAgo at={status.deployedAt} locale={locale} initial="—" />
                  {status.deploySeconds !== null && ` · ${t.seconds(status.deploySeconds)}`}
                </span>
              )}
            </>
          ) : (
            <span className={`${sub} mt-3`}>{t.none}</span>
          )}
          {d && <Updated at={d.at} text={t.updated} />}
        </CardLink>

        <CardLink href={`${pre}/tools/jpy`} track="live-jpy">
          <span className={label}>{t.jpy}</span>
          {jpy ? (
            <>
              <span className={`${big} mt-3`}>{jpy.rate.toFixed(4)}</span>
              <span className={`${sub} mt-3`}>{t.jpyPer(en ? (BANK_EN[jpy.bank] ?? "A Taiwanese bank") : jpy.bank, nf.format(Math.floor(10_000 / jpy.rate)))}</span>
            </>
          ) : (
            <span className={`${sub} mt-3`}>{t.none}</span>
          )}
          {d && <Updated at={jpy?.at || d.at} text={t.updated} />}
        </CardLink>

        {/* GitHub：熱圖裡有可對焦的捲動區（tabIndex），不能整個包在 <a> 裡（巢狀互動元素）→ 標題連結用 after: 撐滿整格 */}
        <div className={`group col-span-2 ${card}`}>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" data-track="live-github" className={`${label} after:absolute after:inset-0 after:z-10 after:content-['']`}>
            {t.github}
          </a>
          {d?.contrib ? (
            xl ? (
              <div className="mt-3 [&_p]:mt-2">
                <ContribHeatmap user="kbs0830" days={d.contrib} en={en} />
              </div>
            ) : (
              <span className="flex items-baseline gap-2 mt-3">
                <span className={big}>{nf.format(contribTotal ?? 0)}</span>
                <span className={sub}>{t.contribUnit}</span>
              </span>
            )
          ) : (
            <span className={`${sub} mt-3`}>{t.none}</span>
          )}
          {d && <Updated at={d.at} text={t.updated} />}
        </div>
      </div>

      {/* 今日市場氣氛（2026-12-14 第四批）：即時格最多 4 格，所以不當第 5 格，放成整排的一條；固定高 7rem */}
      <div className="h-28 mt-6 shrink-0">
        <HomeMarket market={d?.market} locale={locale} />
      </div>

      {/* 下排：仕組み */}
      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-6 flex-1 min-h-0 mt-6">
        <div className="grid grid-rows-[minmax(0,1fr)_auto] gap-6 min-h-0">
          <div className="flex flex-col min-h-0 p-5 3xl:p-6 border border-(--border) rounded-sm bg-(--bg)">
            <div className="flex items-baseline justify-between gap-4">
              <span className={label}>{t.api}</span>
              <Link href={`${pre}/developers` as Route} data-track="live-api-docs" className="text-xs font-light text-(--muted) hover:text-(--accent) transition-colors">
                {t.apiDocs}
              </Link>
            </div>
            <div className="mt-3 flex items-center gap-3 border border-(--border) rounded-sm pl-3 pr-1 py-1">
              <pre className="flex-1 min-w-0 overflow-x-auto font-mono text-sm text-(--text)">
                <code>{CURL}</code>
              </pre>
              <CopyCurl t={t} />
            </div>
            <p className={`${sub} mt-3`}>{t.apiNote}</p>
            <pre aria-label={t.api} className="mt-2 flex-1 min-h-0 overflow-hidden font-mono text-[0.75rem] leading-relaxed text-(--muted) [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
              {apiText}
            </pre>
          </div>

          <form
            className="p-5 3xl:p-6 border border-(--border) rounded-sm bg-(--bg)"
            onSubmit={(e) => {
              e.preventDefault();
              // 空的也照樣過去（問我頁自己有範例問題）；三元會 TS2590（Route 聯集太大），所以都走 askHref
              router.push(askHref(q.trim()));
            }}
          >
            <label htmlFor="home-ask" className={label}>
              {t.ask}
            </label>
            <div className="mt-3 flex items-center gap-3 border-b border-(--border) focus-within:border-(--accent) transition-colors">
              <input
                id="home-ask"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                maxLength={800}
                placeholder={t.askPlaceholder}
                className="flex-1 min-w-0 bg-transparent py-2 text-[0.9375rem] font-light text-(--text) placeholder:text-(--muted) outline-hidden"
              />
              <button type="submit" data-track="live-ask" className="shrink-0 min-h-11 px-2 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors">
                {t.askGo} →
              </button>
            </div>
            <p className={`${sub} mt-3`}>{t.askNote}</p>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              {t.presets.map((p, i) => (
                <Link key={p} href={askHref(p)} data-track={`live-ask-preset-${i + 1}`} className="inline-flex items-center min-h-8 text-xs font-light text-(--text) underline decoration-(--border) underline-offset-4 hover:text-(--accent) hover:decoration-(--accent) transition-colors">
                  {p}
                </Link>
              ))}
            </p>
          </form>
        </div>

        <div className="flex flex-col min-h-0 p-5 3xl:p-6 border border-(--border) rounded-sm bg-(--surface)">
          <div className="flex items-baseline justify-between gap-4">
            <span className={label}>{t.how}</span>
            <Link href={`${pre}/colophon` as Route} data-track="live-colophon" className="text-xs font-light text-(--muted) hover:text-(--accent) transition-colors">
              {t.howLink}
            </Link>
          </div>
          <div className="flex-1 min-h-0 mt-3">
            {d?.diagram && <ColophonDiagram items={d.diagram} en={en} hrefBase={`${pre}/colophon`} className="w-full h-full" />}
          </div>
        </div>
      </div>
    </div>
  );
}

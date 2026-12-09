import type { Route } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { Tiles } from "@/shared/ui/StatCharts";
import { nf } from "@/shared/format";
import { readYearReview } from "@/features/stats/lib/year-review";
import { incidentsEn } from "@/features/ops/lib/incidents-en";
import { hasEnglish, localeHref, type Locale } from "@/shared/i18n/config";

// /2026 跟 /en/2026 共用的畫面（2026-12-02 其他公開頁英文版）。metadata 在各自的 page.tsx。
// 讀即時資料：Shell＋Suspense＋內容元件第一行 connection()；「現在」在元件外的函式取（Cache Components 的規則）。

const load = () => readYearReview(Date.now());

function Shell({ children, locale }: { children: ReactNode; locale: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="2026"
      title={en ? <>kbs0830.com in 2026</> : <>kbs0830.com 的 2026</>}
      intro={en ? "The site's own year, as it recorded it. The numbers are read fresh on every visit with no hand-polishing; no locations, travel plans or personal names." : "網站自己記下來的一年。數字每次開頁面現讀，沒有人工潤飾；不放位置、行程跟本名。"}
    >
      {children}
    </PageShell>
  );
}

export default function YearView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Shell locale={locale}>
      {/* minHeight：載入中頁尾不要出現在第一屏（2026-12-01 A21s 深色全站 CLS 0.205：240px 的佔位讓頁尾露出來，資料一到被推到最下面） */}
      <Suspense fallback={<LoadingBlock minHeight={1000} label={locale === "en" ? "Loading…" : undefined} />}>
        <Content locale={locale} />
      </Suspense>
    </Shell>
  );
}

async function Content({ locale }: { locale: Locale }) {
  await connection();
  const en = locale === "en";
  const lh = (p: Route) => localeHref(locale, p);
  const r = load();
  const pct = r.uptime90 === null ? "—" : `${(r.uptime90 * 100).toFixed(2)}%`;
  return (
    <>
      <p className="text-xs text-(--muted) font-mono mb-6">
        {r.since ? (en ? `${r.since} first commit → ` : `${r.since} 第一個 commit → `) : ""}{en ? "as of" : "截至"} {r.asOf}
      </p>
      <Tiles
        idPrefix="y26a"
        items={[
          [r.commits === null ? "—" : nf.format(r.commits), "commit"],
          [nf.format(r.deploys), en ? "deployments" : "次部署", en ? `${r.rollbacks} of them rolled back automatically (when a new version had a problem, the two-slot setup switched back to the old one).` : `其中自動退回 ${r.rollbacks} 次（新版有問題時雙槽自動切回舊版）。`],
          [String(r.posts), en ? "posts (in Chinese)" : "篇文章"],
          [pct, en ? "availability, last 90 days" : "近 90 天可用率"],
        ]}
      />

      <section className="mb-12">
        <SectionHeading>{en ? "Incidents" : "出過的事 · Incidents"}</SectionHeading>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {r.incidentList.map((i) => (
            <li key={i.id} className="py-3 grid grid-cols-[auto_1fr] gap-x-3 items-baseline">
              <span className="text-[11px] text-(--muted) font-mono">{i.date}</span>
              <span className="text-[15px] sm:text-sm font-light">
                <Link href={lh(`/status#${i.id}` as Route)} className="hover:text-(--accent) transition-colors">
                  {en ? incidentsEn[i.id]?.title : i.title}
                </Link>
                {/* 文章 →：inline-block py-1 -my-1 讓點擊範圍到 24px（WCAG 2.2 target-size），行高不變 */}
                {i.post && (
                  <Link href={lh(`/blog/${i.post}` as Route)} className="inline-block py-1 -my-1 ml-2 text-[11px] text-(--accent) font-mono hover:opacity-70 transition-opacity">
                    {en ? (hasEnglish(`/blog/${i.post}`) ? "Post →" : "Post (in Chinese) →") : "文章 →"}
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-12">
        <SectionHeading>{en ? "Visitors" : "訪客 · Visitors"}</SectionHeading>
        <Tiles
          idPrefix="y26b"
          items={[
            [String(r.countries), en ? "countries have visited" : "個國家有人來過"],
            ...(r.cloudflare
              ? ([
                  [nf.format(r.cloudflare.uniques), en ? "visitors (cumulative)" : "訪客（累計）", en ? `Since ${r.cloudflare.since}; the sum of each day's unique IPs, bots included, as counted by Cloudflare.` : `${r.cloudflare.since} 起；每天不重複 IP 加總，含機器人，Cloudflare 的數字。`],
                  [nf.format(r.cloudflare.pageViews), en ? "page views (cumulative)" : "頁面瀏覽（累計）"],
                ] as [string, string, string?][])
              : []),
          ]}
        />
      </section>

      {r.radar && (
        <section className="mb-12">
          <SectionHeading>{en ? "Home radar" : "自家雷達 · Radar"}</SectionHeading>
          <Tiles
            idPrefix="y26c"
            items={[
              [String(r.radar.days), en ? "days recorded" : "天有紀錄"],
              [nf.format(r.radar.aircraft), en ? "aircraft (sum of each day's unique)" : "架次（每天不重複加總）"],
              [String(r.radar.types), en ? "aircraft types" : "種機型"],
              [nf.format(r.radar.busiest), en ? "most aircraft in one day" : "單日最多架"],
            ]}
          />
          <p className="text-xs text-(--muted) font-light">
            {en ? "Aggregates only, no receiver location. Live status is at " : "只放彙總，不放接收位置。即時狀況在 "}
            <Link href={lh("/radar")} className="text-(--accent) underline underline-offset-4">
              /radar
            </Link>
            {en ? "." : "。"}
          </p>
        </section>
      )}

      <p className="text-xs text-(--muted) font-light">
        {en ? "How each part works: " : "每個環節怎麼運作："}
        <Link href={lh("/colophon")} className="text-(--accent) underline underline-offset-4">
          {en ? "How this site runs" : "本站構造"}
        </Link>
        {en ? " · " : "・"}
        <Link href={lh("/status")} className="text-(--accent) underline underline-offset-4">
          {en ? "Status" : "維運狀態"}
        </Link>
        {en ? " · " : "・"}
        <Link href={lh("/changelog")} className="text-(--accent) underline underline-offset-4">
          {en ? "Changelog" : "更新紀錄"}
        </Link>
      </p>
    </>
  );
}

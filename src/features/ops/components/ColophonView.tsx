import DotList from "@/shared/ui/DotList";
import Phrase from "@/shared/ui/Phrase";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import { readSiteFacts } from "@/features/ops/lib/colophon";
import { Suspense } from "react";
import { connection } from "next/server";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import type { Locale } from "@/shared/i18n/config";
import { localizedNodes } from "@/features/ops/lib/colophon-nodes";
import ColophonDiagram from "@/features/ops/components/ColophonDiagram";

// 中文 /colophon 跟英文 /en/colophon 共用（2026-12-01 雙語版第三階段；原本整份寫在中文頁裡）。英文字在 features/ops/lib/colophon-en.ts，
// 方塊的位置、連線、版面只有這一份。
// 本站構造（TODO A8，2026-11-21）：CLAUDE.md「部署架構」那一大段，做成給人看的一張圖。
// 點圖上的方塊跳到下面那張說明卡（<a href="#…"> ＋ CSS :target，零 JS）。每個方塊上的數字是現在的值（每次請求現讀）。

const loadFacts = () => readSiteFacts(Date.now());

async function ColophonContent({ locale }: { locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  const en = locale === "en";
  const items = localizedNodes(loadFacts(), locale);

  return (
    <Shell locale={locale}>
      <div className="border border-(--border) rounded-sm bg-(--surface) p-3 sm:p-5 mb-12">
        <ColophonDiagram items={items} en={en} />
      </div>

      <div className="space-y-4">
        {items.map((n) => (
          <section
            key={n.id}
            id={n.id}
            className="scroll-mt-24 border border-(--border) rounded-sm p-4 sm:p-5 transition-colors target:border-(--accent) target:bg-(--accent-lt)"
          >
            <h2 className="text-[15px] sm:text-base font-normal text-(--text) font-serif mb-3">
              <DotList items={n.heading.split(" · ").map((h) => (en ? h : <Phrase key={h}>{h}</Phrase>))} />
            </h2>
            <div className="space-y-2 mb-3">
              {n.body.map((p) => (
                <p key={p} className="text-[14px] sm:text-[13px] font-light text-(--text) leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
            {n.facts && n.facts.length > 0 && (
              <ul className="text-xs text-(--muted) font-mono space-y-1 mb-1">
                {n.facts.map((x) => (
                  <li key={x}>▸ {x}</li>
                ))}
              </ul>
            )}
            {n.links && (
              <p className="flex flex-wrap gap-x-4 gap-y-7 mt-3">
                {n.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="inline-block py-3.5 -my-3.5 text-xs text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) font-mono"
                  >
                    {l.label} →
                  </Link>
                ))}
              </p>
            )}
          </section>
        ))}
      </div>

      {/* 站長後台的訪客參觀（TODO G4，2026-11-26）：真的後台要登入，這裡看範例資料版 */}
      <div className="mt-12 border border-(--border) rounded-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div>
          <p className="text-[15px] font-serif text-(--text)">{en ? "Admin back end" : "站長後台 · Admin"}</p>
          <p className="mt-1 text-[13px] font-light text-(--muted) leading-relaxed">
            {en
              ? "Deploys, alerts, traffic and to-dos all live in one back end that only I can log in to. You can tour a copy filled with sample data (the interface is in Chinese)."
              : "部署、告警、流量、待辦都集中在一個只有我能登入的後台。想看長什麼樣，可以用範例資料參觀。"}
          </p>
        </div>
        <Link
          href="/demo/admin"
          className="shrink-0 inline-flex items-center justify-center min-h-11 px-4 rounded-sm border border-(--accent) text-sm text-(--accent) hover:bg-(--accent-lt) transition-colors"
        >
          {en ? "Take the tour →" : "訪客參觀 →"}
        </Link>
      </div>

      <p className="text-xs text-(--muted) font-light mt-12 leading-relaxed">
        {en
          ? "The source code is on GitHub (the site itself, the deploy scripts, the watchdog). Fonts: Noto Serif JP, Geist, Geist Mono."
          : "原始碼都在 GitHub（網站本身、部署腳本、watchdog）。字體：Noto Serif JP、Geist、Geist Mono。"}
      </p>
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components，TODO C13）
function Shell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="Colophon"
      title={en ? "How this site runs" : <DotList items={["本站構造", "Colophon"]} />}
      intro={
        en
          ? "This site is not on a rented cloud server. It runs on the desktop PC in my home. Below is the path a request takes from your browser to that desktop and back. Select a box for details; every number is the current value."
          : "這個網站沒有租雲端主機，跑在我家的桌機上。下面是一個請求從你的瀏覽器到桌機、再回去的路；點方塊看說明，數字都是現在的值。"
      }
    >
      {children}
    </PageShell>
  );
}

export default function ColophonView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <LoadingBlock label={locale === "en" ? "Loading live numbers…" : "讀取即時數字中…"} minHeight={1000} />
        </Shell>
      }
    >
      <ColophonContent locale={locale} />
    </Suspense>
  );
}

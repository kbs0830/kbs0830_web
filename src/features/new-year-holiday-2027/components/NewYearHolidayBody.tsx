import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import JsonLd from "@/shared/ui/JsonLd";
import { faqPageLd } from "@/shared/site/json-ld";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { getFreeway } from "@/features/freeway/lib/live";
import { headline, roadDirLabel } from "@/features/freeway/lib/model";
import { monthDay, twClock } from "@/shared/format";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { NYH_CHECKED, NYH_DAYS, NYH_FAQ, NYH_RELATED, NYH_SRC, NYH_SUMMARY, daysUntilHoliday, holidayPhase, taiwanYmd, type NyhFact, type NyhKind, type NyhSrc } from "@/features/new-year-holiday-2027/lib/new-year-holiday";
import { TDX_SOURCE } from "@/shared/tdx/attribution";
import { tdxSavingNote } from "@/shared/tdx/saving";

// 2026-12-07：2027 元旦連假交通整合頁。靜態外殼＝總結句＋時間軸＋連結；<Suspense> 裡兩塊要看「今天」與即時資料：
//   ① 頂部狀態（連假前倒數／進行中／已結束改導向春節）② 國道此刻最慢的一段（跟 /tools/freeway 共用 tdxCached，不新增 TDX 呼叫）。
// Cache Components：Date.now() 放在元件外的函式 loadNow，connection() 之後才呼叫。

const h2 = "text-sm font-normal text-(--text) tracking-wide";
const KIND: Record<NyhKind, { label: string; mark: string }> = {
  official: { label: "官方公告原文", mark: "●" },
  media: { label: "媒體整理，官方頁面沒讀到", mark: "○" },
  check: { label: "沒讀到，請查官方", mark: "" },
};

async function loadNow() {
  return taiwanYmd(Date.now());
}

function Sources({ src }: { src: NyhSrc[] }) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-(--muted) font-light">
      {src.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" data-track="nyh-source" className="inline-block py-3.5 -my-3.5 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
          {s.short}・{s.date.slice(5).replace("-", "/")} 公布
        </a>
      ))}
      <span>・查證 {NYH_CHECKED.slice(5).replace("-", "/")}</span>
    </p>
  );
}

function Fact({ f }: { f: NyhFact }) {
  const k = KIND[f.kind];
  return (
    <li className="border-t border-(--border) pt-2 first:border-t-0 first:pt-0">
      <p className="text-sm text-(--text) font-light leading-relaxed text-pretty">
        {k.mark && (
          <span aria-hidden className={`mr-1.5 text-[10px] align-[0.15em] ${f.kind === "official" ? "text-(--accent)" : "text-(--muted)"}`}>
            {k.mark}
          </span>
        )}
        <span className="sr-only">{k.label}：</span>
        {f.text}
      </p>
      <Sources src={f.src} />
    </li>
  );
}

/** 連假前／中：倒數或進行中；已結束：導向下一個連假（春節）。春節頁還沒做，先連國道頁 */
async function Status() {
  await connection();
  const today = await loadNow();
  const phase = holidayPhase(today);
  if (phase === "ended") {
    const cny = TW_LONG[2027]?.find((x) => x.start === "2027-02-04");
    return (
      <div role="status" data-nyh-status="ended" className="border border-(--border) bg-(--surface) rounded-sm px-4 py-3">
        <p className="text-sm text-(--text) font-normal">這次連假已結束，下一個連假是春節</p>
        <p className="mt-1 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {cny ? `農曆春節連假 ${monthDay(cny.start)}～${monthDay(cny.end)} 共 ${cny.days} 天（日期取自媒體轉述，以人事行政總處公告為準）。` : ""}
          春節專題頁還沒做，先看國道即時路況。
        </p>
        <Link href={"/tools/freeway" as Route} data-track="nyh-ended-freeway" className="mt-1 inline-flex min-h-11 items-center text-sm text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
          國道即時路況 →
        </Link>
      </div>
    );
  }
  return (
    <p data-nyh-status={phase} className="text-xs text-(--muted) font-light">
      {phase === "during" ? "連假（疏運期間）進行中" : `離連假第一天 1/1 還有 ${daysUntilHoliday(today)} 天`}
    </p>
  );
}

/** 國道此刻最慢的一段：跟 /tools/freeway 同一份 tdxCached（5 分鐘），只讀不另外打 */
async function FreewayCard() {
  await connection();
  const data = await getFreeway();
  const worst = data ? headline(data.rows).worst : null;
  return (
    <section aria-labelledby="nyh-live" className="mt-6 border-l-2 border-(--accent) pl-4">
      <h2 id="nyh-live" className={h2}>國道現在最塞的一段</h2>
      {data && worst ? (
        <>
          <p data-nyh-live className="mt-1 text-sm text-(--text) font-light leading-relaxed text-pretty">
            {roadDirLabel(worst.road, worst.dir)} {worst.from}→{worst.to}，時速約 {Math.round(worst.speed)} 公里（全國 {headline(data.rows).total} 段裡最慢的一段）。
          </p>
          <p className="text-xs text-(--muted) font-light">更新於 {twClock(data.fetchedAt)}{data.stale ? "（來源暫時連不上，這是上一次的資料）" : ""}{tdxSavingNote(false) ? `・${tdxSavingNote(false)}` : ""}。{TDX_SOURCE.zh}。</p>
        </>
      ) : (
        <p className="mt-1 text-sm text-(--muted) font-light">暫時拿不到國道即時資料，稍後再看。</p>
      )}
      <Link href={"/tools/freeway" as Route} data-track="nyh-live-freeway" className="inline-flex min-h-11 items-center text-sm text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
        看完整國道路況 →
      </Link>
    </section>
  );
}

export default function NewYearHolidayBody() {
  return (
    <>
      <Suspense fallback={<LoadingBlock />}>
        <Status />
      </Suspense>
      <p className="mt-3 text-xs text-(--muted) font-light">資料查證日：{NYH_CHECKED}</p>
      <p data-nyh-summary className="mt-3 border-l-2 border-(--accent) pl-4 text-base font-normal text-(--text) leading-relaxed text-pretty">
        {NYH_SUMMARY}
      </p>
      <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        日期依高公局與台鐵公告；人事總處日曆是圖檔讀不到，以{" "}
        <a href={NYH_SRC.dgpa.url} target="_blank" rel="noopener noreferrer" data-track="nyh-source" className="underline underline-offset-2 hover:text-(--accent)">
          官方日曆
        </a>
        為準。
      </p>

      <Suspense fallback={<LoadingBlock />}>
        <FreewayCard />
      </Suspense>

      <section aria-labelledby="nyh-timeline" className="mt-8">
        <h2 id="nyh-timeline" className={h2}>12/31 跨年 → 1/3 收假，每天注意什麼</h2>
        <p className="mt-1 mb-4 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          ● 官方公告原文　○ 只在媒體整理讀到，官方頁面沒讀到，請以官方為準。這頁沒有今年的車流預測，因為官方沒有公布。
        </p>
        <ol className="space-y-6">
          {NYH_DAYS.map((d) => (
            <li key={d.id} id={d.id}>
              <article aria-labelledby={`${d.id}-h`} className="border-l-2 border-(--accent) pl-4">
                <h3 id={`${d.id}-h`} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-serif text-xl font-normal text-(--text)">{d.md}</span>
                  <span className="text-sm text-(--muted) font-light">（{d.week}）</span>
                  <span className="text-xs text-(--muted) font-light">{d.tag}</span>
                </h3>
                <p className="mt-1 text-sm text-(--text) font-normal leading-relaxed text-pretty">{d.focus}</p>
                <ul className="mt-2 space-y-1.5">
                  {d.facts.map((f) => (
                    <Fact key={f.text.slice(0, 24)} f={f} />
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <nav aria-label="接著看" className="mt-8 flex flex-wrap items-center gap-x-4 text-sm font-light">
        <span className="text-(--muted)">接著看</span>
        {NYH_RELATED.map((r) => (
          <Link key={r.href} href={r.href as Route} data-track={r.track} className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            {r.label}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="nyh-faq" className="mt-2 border-y border-(--border) divide-y divide-(--border)">
        <JsonLd data={faqPageLd(NYH_FAQ, "zh-Hant")} />
        <h2 id="nyh-faq" className="sr-only">常見問答</h2>
        {NYH_FAQ.map((it) => (
          <details key={it.q} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-light text-(--text) leading-relaxed [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{it.q}</span>
              <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <p className="pb-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">{it.a}</p>
          </details>
        ))}
      </section>

      <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        出處：高公局 2026-11-25 公告、交通部台鐵新聞稿 2026-11-20、高鐵公告 2026-12-01，查證日 {NYH_CHECKED}；標「媒體整理」的官方頁面沒讀到，沒有用猜的補。
      </p>
    </>
  );
}

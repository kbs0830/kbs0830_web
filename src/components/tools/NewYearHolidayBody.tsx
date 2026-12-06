import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { getFreeway } from "@/lib/freeway/live";
import { headline, roadDirLabel } from "@/lib/freeway/model";
import { monthDay, twClock } from "@/lib/format";
import { TW_LONG } from "@/lib/tools/tw-jp-holidays";
import { NYH_CHECKED, NYH_DAYS, NYH_RELATED, NYH_SRC, NYH_SUMMARY, daysUntilHoliday, holidayPhase, taiwanYmd, type NyhFact, type NyhKind, type NyhSrc } from "@/lib/tools/new-year-holiday";
import { TDX_SOURCE } from "@/lib/tdx/attribution";

// 2026-12-07：2027 元旦連假交通整合頁。靜態外殼＝總結句＋時間軸＋連結；<Suspense> 裡兩塊要看「今天」與即時資料：
//   ① 頂部狀態（連假前倒數／進行中／已結束改導向春節）② 國道此刻最慢的一段（跟 /tools/freeway 共用 tdxCached，不新增 TDX 呼叫）。
// Cache Components：Date.now() 放在元件外的函式 loadNow，connection() 之後才呼叫。

const h2 = "text-sm font-normal text-(--text) tracking-wide";
const srcLink = "inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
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
    <p className="flex flex-wrap items-center gap-x-3 text-xs text-(--muted) font-light">
      <span>出處：</span>
      {src.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" data-track="nyh-source" className={srcLink}>
          {s.label}（{s.date} 公布）
        </a>
      ))}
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
      <p className="text-xs text-(--muted) font-light">查證日 {NYH_CHECKED}</p>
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
    <section aria-labelledby="nyh-live" className="mt-8 border-l-2 border-(--accent) pl-4">
      <h2 id="nyh-live" className={h2}>國道現在最塞的一段</h2>
      {data && worst ? (
        <>
          <p data-nyh-live className="mt-1 text-sm text-(--text) font-light leading-relaxed text-pretty">
            {roadDirLabel(worst.road, worst.dir)} {worst.from}→{worst.to}，時速約 {Math.round(worst.speed)} 公里（全國 {headline(data.rows).total} 段裡最慢的一段）。
          </p>
          <p className="text-xs text-(--muted) font-light">更新於 {twClock(data.fetchedAt)}{data.stale ? "（來源暫時連不上，這是上一次的資料）" : ""}。{TDX_SOURCE.zh}。</p>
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
        放假日期：高公局與台鐵公告都以 1/1～1/3 為連假；人事行政總處的 116 年辦公日曆是圖檔、我讀不到內容，所以日期以{" "}
        <a href={NYH_SRC.dgpa.url} target="_blank" rel="noopener noreferrer" data-track="nyh-source" className="underline underline-offset-2 hover:text-(--accent)">
          官方日曆
        </a>
        為準。
      </p>

      <Suspense fallback={<LoadingBlock />}>
        <FreewayCard />
      </Suspense>

      <section aria-labelledby="nyh-timeline" className="mt-10">
        <h2 id="nyh-timeline" className={h2}>12/31 跨年 → 1/3 收假，每天注意什麼</h2>
        <p className="mt-1 mb-4 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          ● 官方公告原文　○ 只在媒體整理讀到，官方頁面沒讀到，請以官方為準。這頁沒有今年的車流預測，因為官方沒有公布。
        </p>
        <ol className="space-y-8">
          {NYH_DAYS.map((d) => (
            <li key={d.id} id={d.id}>
              <article aria-labelledby={`${d.id}-h`} className="border-l-2 border-(--accent) pl-4">
                <h3 id={`${d.id}-h`} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-serif text-xl font-normal text-(--text)">{d.md}</span>
                  <span className="text-sm text-(--muted) font-light">（{d.week}）</span>
                  <span className="text-xs text-(--muted) font-light">{d.tag}</span>
                </h3>
                <p className="mt-1 text-sm text-(--text) font-normal leading-relaxed text-pretty">{d.focus}</p>
                <ul className="mt-3 space-y-2">
                  {d.facts.map((f) => (
                    <Fact key={f.text.slice(0, 24)} f={f} />
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="nyh-related" className="mt-12">
        <h2 id="nyh-related" className={h2}>各交通工具、跨年去日本</h2>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {NYH_RELATED.map((r) => (
            <li key={r.href}>
              <Link href={r.href as Route} data-track={r.track} className="flex h-full min-h-11 items-center border border-(--border) rounded-sm bg-(--surface) px-3 py-2 text-sm font-light leading-snug hover:border-(--accent) transition-colors">
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

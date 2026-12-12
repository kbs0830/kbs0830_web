import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import Phrase from "@/shared/ui/Phrase";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import CorridorBars, { type BarData } from "@/features/freeway/components/CorridorBars";
import FreewayRanking, { type RankRow } from "@/features/freeway/components/FreewayRanking";
import { twClock, durationText } from "@/shared/format";
import { tdxSavingNote } from "@/shared/tdx/saving";
import { getFreeway, SECTIONS, SECTIONS_UPDATED, type FreewayData } from "@/features/freeway/lib/live";
import { cityTimes, corridorBar, headline, roadDirLabel, sortRows, dirLabel, type Row } from "@/features/freeway/lib/model";
import { TDX_SOURCE } from "@/shared/tdx/attribution";

// 國道即時路況 /tools/freeway（2026-12-06）：頁框是靜態外殼，路況在 <Suspense> 裡串流（照 /radar：內容元件第一行 await connection()）。
// 資料：TDX /v2/Road/Traffic/Live/Freeway，全站每 5 分鐘最多打 1 次（見 features/freeway/lib/live.ts 的用量說明）。
// CCTV 影像先不嵌（CSP、授權未確認），只做文字和圖。目前只有中文版。
const RANK_N = 30;
const link = "underline underline-offset-2 hover:text-(--accent)";

function Shell({ children }: { children: ReactNode }) {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Freeway"
      title={<Phrase>國道即時路況</Phrase>}
      intro="現在國道最塞的是哪一段、全國有幾段壅塞，國 1、國 3 哪裡慢，台北開到台中、高雄大約多久。"
    >
      {children}
    </PageShell>
  );
}

const where = (r: Row) => `${r.from}→${r.to}`;

function headlineText(rows: Row[]) {
  const h = headline(rows);
  if (!h.worst) return "目前沒有可用的路段資料。";
  const w = h.worst;
  const spot = `${roadDirLabel(w.road, w.dir)} ${where(w)}（時速 ${w.speed}）`;
  return h.congested > 0 ? `現在國道最塞的是${spot}，全國 ${h.congested} 段壅塞。` : `現在國道沒有壅塞路段，最慢的是${spot}。`;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-sm font-normal text-(--text) tracking-wide">{title}</h2>
      {hint && <p className="mt-1 mb-4 text-xs font-light text-(--muted) text-pretty">{hint}</p>}
      {!hint && <div className="mb-4" />}
      {children}
    </section>
  );
}

function Content({ data }: { data: FreewayData }) {
  const { rows } = data;
  const rank: RankRow[] = sortRows(rows, "speed", "asc")
    .slice(0, RANK_N)
    .map((r) => ({ id: r.id, label: roadDirLabel(r.road, r.dir), where: where(r), speed: r.speed, timeSec: r.timeSec, level: r.level, len: r.len }));
  const bars: BarData[] = ["國道1號", "國道3號"].flatMap((road) =>
    ["S", "N"].flatMap((dir) => {
      const b = corridorBar(SECTIONS, data.liveById, road, dir);
      return b ? [{ label: b.label, dirText: dirLabel(dir), congested: b.congested, segs: b.segs, ticks: b.ticks }] : [];
    }),
  );
  const cities = cityTimes(SECTIONS, data.liveById);
  const min = (s: number) => durationText(Math.round(s / 60) * 60);
  return (
    <>
      <p className="font-serif text-2xl leading-snug text-(--text) text-pretty sm:text-3xl">{headlineText(rows)}</p>
      <p className="mt-3 text-xs font-light text-(--muted)">
        {data.stale ? `目前拿不到新資料，顯示的是 ${twClock(data.snapshot.updatedAt)} 的路況` : `更新於 ${twClock(data.snapshot.updatedAt)}`}
        ・{tdxSavingNote(false) ?? "每 5 分鐘更新"}・共 {rows.length} 個路段・壅塞＝時速不到 40
      </p>

      <Section title="壅塞排行 · 最慢的 30 段" hint="時速由低到高。換成「快 → 慢」可以看這 30 段裡跑得最順的。">
        <FreewayRanking rows={rank} />
      </Section>

      <Section title="國 1、國 3 壅塞條" hint="左邊是北、右邊是南，顏色越深越塞；點條上任何地方看那一段的時速。">
        <CorridorBars bars={bars} />
      </Section>

      <Section title="城市之間現在開多久" hint="國道 1 號，把中間每一段現在的旅行時間加起來；中間缺一段資料就不顯示，不拿別段估。">
        {cities.length === 0 ? (
          <p className="text-sm font-light text-(--muted)">目前有幾段拿不到資料，算不出城市之間的時間。</p>
        ) : (
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {cities.map((c) => {
              const slow = c.limitSec !== null ? Math.round((c.nowSec - c.limitSec) / 60) : null;
              const [a, b] = c.dir === "S" ? [c.from, c.to] : [c.to, c.from];
              return (
                <li key={`${c.from}${c.to}${c.dir}`} className="flex items-baseline justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-light text-(--text)">
                      {a} → {b}
                    </p>
                    <p className="mt-0.5 text-xs font-light text-(--muted)">
                      {Math.round(c.km)} 公里・平均時速 {Math.round(c.avgSpeed)}
                      {slow !== null && (slow > 3 ? `・比照速限多 ${slow} 分鐘` : "・跟照速限開差不多")}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-medium tabular-nums text-(--text)">{min(c.nowSec)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="不開車的話">
        <p className="text-sm font-light leading-relaxed text-(--muted) text-pretty">
          國道塞的時候，客運跟著塞。看{" "}
          <Link href="/tools/intercity-bus" className={link}>
            國道客運路線、班次、票價
          </Link>
          ，或改搭{" "}
          <Link href="/tools/thsr" className={link}>
            高鐵
          </Link>
          。
        </p>
      </Section>
    </>
  );
}

async function Live() {
  await connection(); // Cache Components：下面讀的是即時資料
  const data = await getFreeway();
  return (
    <>
      <ToolJsonLd href="/tools/freeway" />
      {data ? (
        <Content data={data} />
      ) : (
        <p className="text-sm font-light leading-relaxed text-(--muted) text-pretty">
          暫時拿不到國道即時資料（交通部 TDX 沒有回應），稍後再來看。要先看看路況，可以到{" "}
          <a href="https://1968.freeway.gov.tw/" target="_blank" rel="noopener noreferrer" className={link}>
            高速公路局 1968
          </a>
          。
        </p>
      )}
      <ToolFaq href="/tools/freeway" />
      <ToolNote href="/tools/freeway">
        <p>
          路況是交通部 TDX 的國道即時資料，來源約每 1 分鐘更新，本站每 5 分鐘抓一次（全站共用，不是每位訪客各抓一次）。路段名稱與里程是建置時從 TDX 路段資料抓下來的（
          {SECTIONS_UPDATED ? `資料日 ${SECTIONS_UPDATED.slice(0, 10)}` : "靜態檔"}）。
        </p>
        <p>
          壅塞等級用 TDX 的分級：1 級時速 80 以上、2 級 60～79、3 級 40～59、4 級 25～39、5 級約 15 以下；4、5 級算壅塞。城市間時間是路段旅行時間加總，不含交流道進出與休息；連假與事故以高速公路局公告為準。
        </p>
        <p>
          {TDX_SOURCE.zh}（
          <a href={TDX_SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
            tdx.transportdata.tw
          </a>
          ，<a href={TDX_SOURCE.license} target="_blank" rel="noopener noreferrer" className={link}>政府資料開放授權條款第 1 版</a>）。
        </p>
        <p>排行涵蓋全部國道路段（含國 2、國 5、國 10 等）；即時影像（CCTV）因授權未確認，先不放。</p>
      </ToolNote>
    </>
  );
}

export default function FreewayView() {
  return (
    <Suspense
      fallback={
        <Shell>
          <LoadingBlock label="讀取國道路況中…" minHeight={900} />
        </Shell>
      }
    >
      <Shell>
        <Live />
      </Shell>
    </Suspense>
  );
}

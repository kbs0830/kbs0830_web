import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { Tiles } from "@/shared/ui/StatCharts";
import { KEEP_DAYS, readAskLog, summarizeAsk, type AskEntry } from "@/features/ai/lib/ask-log";
import { topicsOf, type AskTopic } from "@/features/ai/lib/ask-topics";
import { nf, twDateTime } from "@/shared/format";

// 站長後台 · 問我（2026-11-27）：訪客在 /ask 問過什麼、小助理怎麼答、哪些沒答完、沒有來源的（＝知識庫可能缺東西）。
// 資料 data/ask-log.jsonl（features/ai/lib/ask-log.ts）：不含 IP，email／電話已遮掉，保留 90 天。訪客參觀（/demo/admin）看不到這頁。
export const metadata: Metadata = { title: "問我紀錄" };

const intro = `訪客在 /ask 問的問題與小助理的回答，保留 ${KEEP_DAYS} 天。不含 IP。`;

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="問我紀錄" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminAsk />
    </Suspense>
  );
}

// 台灣時間 MM/DD HH:mm（放元件外：Date 的運算不要在元件本體跑）

function load() {
  const entries = readAskLog({ limit: 300 });
  return { entries, stats: summarizeAsk(entries, Date.now()) };
}

async function AdminAsk() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  const { entries, stats } = load();
  const topics = await topicsOf(entries);
  return (
    <AdminShell title="問我紀錄" intro={intro}>
      <Tiles
        items={[
          [nf.format(stats.total), "總共 · Total"],
          [nf.format(stats.week), "近 7 天 · 7 days"],
          [stats.avgMs === null ? "–" : `${(stats.avgMs / 1000).toFixed(1)} 秒`, "平均回應 · Avg"],
          [nf.format(stats.failed), "沒答完 · Failed", "逾時、模型沒開、或訪客中途關掉。"],
        ]}
      />
      {stats.top.length > 0 && (
        <p className="mb-6 text-sm text-(--muted) font-light">
          重複被問：{stats.top.map(([q, n]) => `「${q}」×${n}`).join("、")}
        </p>
      )}
      {topics && <Topics topics={topics} />}
      {entries.length === 0 ? (
        <p className="text-sm text-(--muted) font-light">還沒有人問過。</p>
      ) : (
        <>
          <p className="mb-3 text-xs text-(--muted) font-light">
            最近 {entries.length} 筆，新的在上面。「無來源」是答案沒有對應的作品／文章（可能來自基本資料，也可能是知識庫缺東西）。
          </p>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {entries.map((e) => (
              <Row key={e.t} e={e} />
            ))}
          </ul>
        </>
      )}
    </AdminShell>
  );
}

// 主題分群（features/ai/lib/ask-topics.ts）：同一件事的不同問法放一起，標題是群裡最有代表性的那題；
// 「沒找到」＝檢索當下沒有任何對應的文章／作品／基本資料（只算 2026-11-30 之後的紀錄，更早的沒有這個欄位）
function Topics({ topics }: { topics: AskTopic[] }) {
  const shown = topics.slice(0, 8);
  return (
    <section className="mb-8">
      <h2 className="text-sm font-normal text-(--text) mb-1">常被問的主題 · Topics</h2>
      <p className="mb-3 text-xs text-(--muted) font-light">
        最近的提問依意思分群（不是關鍵字）。「沒找到」是檢索沒對到任何作品／文章（問的若是學歷、所在地這類基本資料，也會算進來），多的主題就是網站可能缺內容、值得補一篇的地方。
      </p>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {shown.map((t) => (
          <li key={t.label} className="py-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm font-light">
            <span className="font-mono text-xs text-(--muted) shrink-0 w-12">×{t.count}</span>
            <span className="min-w-0 flex-1 text-(--text) wrap-anywhere">
              {t.label}
              {t.others.length > 0 && <span className="text-(--muted)">　（{t.others.join("、")}）</span>}
            </span>
            {t.miss > 0 && <span className="shrink-0 font-mono text-[11px] text-(--warn)">沒找到 {t.miss}</span>}
          </li>
        ))}
      </ul>
      {topics.length > shown.length && <p className="mt-2 text-xs text-(--muted) font-light">另外還有 {topics.length - shown.length} 個只被問過一兩次的主題。</p>}
    </section>
  );
}

function Row({ e }: { e: AskEntry }) {
  return (
    <li className="py-3">
      <details>
        <summary className="cursor-pointer list-none flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm font-light">
          <span className="font-mono text-xs text-(--muted) shrink-0 w-24">{twDateTime(e.t)}</span>
          <span className="order-last basis-full sm:order-none sm:basis-0 min-w-0 flex-1 text-(--text) wrap-anywhere">{e.q}</span>
          <span className="shrink-0 font-mono text-[11px] text-(--muted)">
            {e.ok ? `${(e.ms / 1000).toFixed(1)}s` : "失敗"}
            {e.turn > 1 && ` · 第${e.turn}問`}
            {e.ok && e.src.length === 0 && " · 無來源"}
          </span>
        </summary>
        <div className="mt-2 ml-0 sm:ml-27 space-y-2 text-sm font-light text-(--muted) leading-relaxed">
          <p className="whitespace-pre-wrap wrap-anywhere">{e.a || "（沒有回答）"}</p>
          {e.src.length > 0 && <p className="font-mono text-xs">來源：{e.src.join("、")}</p>}
        </div>
      </details>
    </li>
  );
}

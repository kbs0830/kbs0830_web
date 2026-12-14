import type { Route } from "next";
import Link from "next/link";
import { AdminDirectory, AdminQuick } from "@/features/admin/components/AdminDirectory";
import { AdminSection, AdminTiles, type Tone } from "@/features/admin/components/AdminShell";
import LogList from "@/features/admin/components/LogList";
import SeriesChart, { type SeriesPoint } from "@/features/admin/components/SeriesChart";
import { ShareList } from "@/shared/ui/StatCharts";

// 後台頁面的「畫面」那一層（TODO G4，2026-11-26）：真後台（features/admin/lib/views.ts 從檔案／資料庫產生）跟
// 訪客參觀（features/admin/lib/demo-data.ts 的範例）給同一種資料，畫面只有一份。Server Component，資料要能序列化。

export type ViewTile = { label: string; value: string; tone?: Tone; sub?: string };
type ViewLogRow = { time: string; text: string; tone?: "ok" | "warn" };
export type ViewBlock =
  | { kind: "log"; title: string; en?: string; rows: ViewLogRow[]; limit?: number; empty?: string }
  | { kind: "share"; title: string; en?: string; entries: [string, number][]; total: number; note?: string; empty?: string }
  | { kind: "series"; title: string; en?: string; points: SeriesPoint[]; unit: string; warn?: number; min?: number; max?: number }
  | { kind: "facts"; title: string; en?: string; rows: [string, string][] }
  // 有自己標題的一組數字磚（/admin/ops 的「主機」，2026-12-02）
  | { kind: "tiles"; title: string; en?: string; items: ViewTile[]; note?: string }
  // 同一份資料已經在別頁、這裡只放連結（C10，2026-12-11：熱門頁面／來源只留在報表）
  | { kind: "link"; title: string; en?: string; text: string; href: Route; cta: string };
/** 總覽頂端「要你處理」的一類（C6）：count 0 的不畫；href 沒給＝那一頁訪客參觀沒有，只顯示不連 */
export type InboxEntry = { label: string; count: number; href?: Route; tone?: "warn"; items: string[] };
export type ViewModel = { inbox?: InboxEntry[]; tiles: ViewTile[]; blocks: ViewBlock[] };

/** pages：總覽才給——「要你處理」底下放常用四頁、最底下列其他頁（AdminDirectory，2026-12-14） */
export default function AdminView({ model, pages }: { model: ViewModel; pages?: "/admin" | "/demo/admin" }) {
  return (
    <>
      {model.inbox && <Inbox entries={model.inbox} />}
      {pages && <AdminQuick base={pages} />}
      <AdminTiles items={model.tiles} />
      {model.blocks.map((b) =>
        b.kind === "log" ? (
          <AdminSection key={b.title} title={b.title} en={b.en} count={b.rows.length}>
            <LogList rows={b.rows} limit={b.limit} empty={b.empty} />
          </AdminSection>
        ) : b.kind === "series" ? (
          <AdminSection key={b.title} title={b.title} en={b.en}>
            <SeriesChart points={b.points} unit={b.unit} warn={b.warn} min={b.min} max={b.max} label={b.title} />
          </AdminSection>
        ) : b.kind === "tiles" ? (
          <AdminSection key={b.title} title={b.title} en={b.en}>
            <AdminTiles items={b.items} />
            {b.note && <p className="-mt-6 text-[13px] font-light text-(--muted) leading-relaxed">{b.note}</p>}
          </AdminSection>
        ) : b.kind === "link" ? (
          <AdminSection key={b.title} title={b.title} en={b.en}>
            <p className="text-sm font-light text-(--muted) leading-relaxed">
              {b.text}
              <Link prefetch={false} href={b.href} className="ml-1 text-(--accent) underline underline-offset-2">
                {b.cta}
              </Link>
            </p>
          </AdminSection>
        ) : b.kind === "facts" ? (
          <AdminSection key={b.title} title={b.title} en={b.en}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {b.rows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-(--muted) font-light">{k}</dt>
                  <dd className="text-(--text) font-light break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </AdminSection>
        ) : (
          <AdminSection key={b.title} title={b.title} en={b.en}>
            {b.entries.length === 0 && b.empty ? (
              <p className="text-sm font-light text-(--muted)">{b.empty}</p>
            ) : (
              <ShareList entries={b.entries} total={b.total} />
            )}
            {b.note && <p className="mt-3 text-[13px] font-light text-(--muted) leading-relaxed">{b.note}</p>}
          </AdminSection>
        ),
      )}
      {pages && <AdminDirectory base={pages} />}
    </>
  );
}

/**
 * 總覽頂端「要你處理」（2026-12-11，三家 AI 討論 C6）：手機第一屏就看到哪些事在等站長，一列一類、整列可點（≥ 44px）。
 * 左邊一條狀態色：告警＝--warn，其他＝--accent（後台狀態色照現有的用）。每類最多列 2 個名稱，其餘寫「…等 N 項」。
 * 全部是 0：只剩一行「今天沒有要你處理的事」，不佔版面
 */
function Inbox({ entries }: { entries: InboxEntry[] }) {
  const due = entries.filter((e) => e.count > 0);
  if (due.length === 0) {
    return (
      <p data-inbox className="mb-6 flex items-center gap-2 text-sm font-light text-(--muted)">
        <span aria-hidden className="size-1.5 rounded-full bg-(--ok)" />
        今天沒有要你處理的事
      </p>
    );
  }
  const total = due.reduce((n, e) => n + e.count, 0);
  return (
    <section data-inbox aria-labelledby="admin-inbox" className="mb-6">
      <h2 id="admin-inbox" className="flex items-baseline gap-2 mb-2 text-sm text-(--text)">
        要你處理
        <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-(--muted)">Inbox</span>
        <span className="ml-auto font-mono text-[11px] text-(--muted)">{total}</span>
      </h2>
      <ul className="border border-(--border) rounded-sm divide-y divide-(--border)">
        {due.map((e) => {
          const names = e.items.slice(0, 2).join("、") + (e.count > 2 ? `…等 ${e.count} 項` : "");
          const body = (
            <>
              <span aria-hidden className={`absolute left-0 inset-y-0 w-[3px] ${e.tone === "warn" ? "bg-(--warn)" : "bg-(--accent)"}`} />
              <span className="flex items-baseline gap-2">
                <span className="text-sm text-(--text)">{e.label}</span>
                <span className={`ml-auto font-mono text-sm tabular-nums ${e.tone === "warn" ? "text-(--warn)" : "text-(--accent)"}`}>{e.count}</span>
                {e.href && <span aria-hidden className="text-xs text-(--muted)">→</span>}
              </span>
              {names && <span className="block mt-0.5 text-xs font-light text-(--muted) truncate">{names}</span>}
            </>
          );
          return (
            <li key={e.label}>
              {e.href ? (
                <Link prefetch={false} href={e.href} className="relative block min-h-11 pl-4 pr-3 py-2.5 hover:bg-(--surface) transition-colors">
                  {body}
                </Link>
              ) : (
                <div className="relative min-h-11 pl-4 pr-3 py-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

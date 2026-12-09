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
  | { kind: "tiles"; title: string; en?: string; items: ViewTile[]; note?: string };
export type ViewModel = { tiles: ViewTile[]; blocks: ViewBlock[] };

export default function AdminView({ model }: { model: ViewModel }) {
  return (
    <>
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
    </>
  );
}

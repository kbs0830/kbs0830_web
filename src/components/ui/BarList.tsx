import type { ReactNode } from "react";

// 橫向長條清單（2026-12-03，包 E）：把冷冰冰的表格換成「一列一個項目、每列 1～2 條長條」。
// 純 CSS（寬度 %）、Server Component、沒有 JS。每條長條旁邊一定印出數字與名稱，所以不只靠顏色／長度判讀。
// scale：所有列共用同一個最大值，列與列才比得出長短。
export type Bar = { name: string; value: number; text: string; tone?: "accent" | "muted" };
export type BarRow = { key: string; label: ReactNode; sub?: string; bars: Bar[] };

export default function BarList({ rows, label }: { rows: BarRow[]; label: string }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.bars.map((b) => b.value)));
  const multi = rows.some((r) => r.bars.length > 1);
  const legend = multi ? rows[0].bars.map((b) => ({ name: b.name, tone: b.tone ?? "accent" })) : [];
  return (
    <div>
      {legend.length > 0 && (
        // data-align-ignore：圖例盒子本身對齊格線，但第一個字前面有色塊，「第一個字的左緣」本來就偏右（對齊檢查 scripts/lib/align.mjs 不量）
        <p data-align-ignore className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-(--muted)">
          {legend.map((l) => (
            <span key={l.name} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`inline-block h-2 w-4 rounded-xs ${l.tone === "accent" ? "bg-(--accent)" : "bg-(--muted)/50"}`} />
              {l.name}
            </span>
          ))}
        </p>
      )}
      <ul aria-label={label} className="divide-y divide-(--border) border-y border-(--border)">
        {rows.map((r) => (
          <li key={r.key} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[9rem_1fr] sm:items-center">
            <div className="text-sm font-light text-(--text)">
              {r.label}
              {r.sub && <span className="ml-2 font-mono text-xs text-(--muted)">{r.sub}</span>}
            </div>
            <div className="space-y-1.5">
              {r.bars.map((b) => (
                <div key={b.name} className="flex items-center gap-3">
                  <div className="h-2.5 flex-1 rounded-xs bg-(--surface)">
                    <div className={`h-full rounded-xs ${b.tone === "muted" ? "bg-(--muted)/50" : "bg-(--accent)"}`} style={{ width: `${Math.max(0.5, (b.value / max) * 100)}%` }} />
                  </div>
                  <span className="w-24 shrink-0 text-right font-mono text-xs text-(--text)">{b.text}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

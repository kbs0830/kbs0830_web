import type { ReactNode } from "react";
import type { MarkKind } from "@/components/transport/RouteStrip";

// 縱向路線時間軸（2026-12-03，parts/18.md §10.3）：一班車沿途每一站一列——左邊時刻、中間路線與站點、右邊站名與這站發生的事（待避、交會、誤點）。
// 像鐵路 App 的「停靠站」畫面；手機上每列 ≥44px，可以放按鈕（被誰超過 → 點了改查那班）。站很多的台鐵也能用（不停的站可以收成細列）。
// Server／Client 都能用（沒有 state）；按鈕的行為由呼叫端放在 note 裡。
export interface TimelineRow {
  key: string | number;
  station: string;
  /** 時刻（HH:MM）；不停的站沒有 */
  time?: string;
  stopped: boolean;
  end?: "from" | "to";
  mark?: MarkKind;
  /** 這一站發生的事（文字＋按鈕） */
  note?: ReactNode;
}

export default function RouteTimeline({ rows, label, hideSkipped = false }: { rows: readonly TimelineRow[]; label: string; hideSkipped?: boolean }) {
  const shown = hideSkipped ? rows.filter((r) => r.stopped || r.mark) : rows;
  return (
    <ol aria-label={label} className="relative">
      {shown.map((r, i) => {
        const last = i === shown.length - 1;
        const dot = r.end
          ? "size-4 rounded-full border-2 border-(--accent) bg-(--accent)"
          : r.mark
            ? `size-3 rotate-45 rounded-[2px] border-2 ${r.mark === "delay" ? "border-(--warn) bg-(--warn)" : "border-(--accent) bg-(--accent-light)"}`
            : r.stopped
              ? "size-2.5 rounded-full border-2 border-(--accent) bg-(--bg)"
              : "size-2 rounded-full border border-(--border) bg-(--bg)";
        return (
          <li key={r.key} className={`grid grid-cols-[3.25rem_1.5rem_minmax(0,1fr)] gap-x-2 ${r.stopped || r.mark ? "min-h-11" : "min-h-7"}`}>
            <span className={`pt-2.5 text-right font-mono text-sm ${r.stopped ? "text-(--text)" : "text-(--muted)"}`}>{r.time ?? ""}</span>
            <span aria-hidden className="relative flex justify-center">
              {/* 路線：上下兩段，第一站沒有上段、最後一站沒有下段 */}
              {i > 0 && <span className="absolute top-0 h-4 w-[2px] bg-(--accent)/60" />}
              {!last && <span className="absolute top-4 bottom-0 w-[2px] bg-(--accent)/60" />}
              <span className="relative mt-[11px] flex size-4 items-center justify-center">
                <span className={`block ${dot}`} />
              </span>
            </span>
            <div className={`min-w-0 pb-2 ${r.stopped || r.mark ? "pt-2" : "pt-1"}`}>
              <p className={`text-sm leading-6 ${r.end || r.mark ? "text-(--text)" : r.stopped ? "font-light text-(--text)" : "text-xs font-light text-(--muted)"}`}>{r.station}</p>
              {r.note && <div className="mt-1 text-xs font-light leading-relaxed text-(--muted)">{r.note}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

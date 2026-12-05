"use client";

import type { ReactNode } from "react";

// 可點的車次（2026-12-03，parts/18.md §10.1-2）：點了「改查這班」。外觀是有底線的等寬數字，觸控高度 ≥44px（用負 margin 不撐高行距）。
// label 用 sr-only 接在看得到的字後面（不用 aria-label：可及名稱要包含看得到的字，axe label-content-name-mismatch）。
export default function TrainButton({ no, onClick, label, children }: { no: number | string; onClick: () => void; label: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      data-track="train-open"
      onClick={onClick}
      className="-my-2.5 inline-flex min-h-11 items-center gap-1 font-mono text-(--text) underline decoration-(--border) underline-offset-4 transition-colors hover:text-(--accent) hover:decoration-(--accent)"
    >
      {children ?? no}
      <span className="sr-only">{label}</span>
    </button>
  );
}

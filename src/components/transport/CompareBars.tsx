"use client";

import type { ReactNode } from "react";

// 比較長條（2026-12-03，parts/18.md §10.3）：票價、行車時間、班次、待避次數這類「誰比較多」。
// 每列：名稱｜長條｜數值文字（數字一定有文字，不只靠長度）。onSelect：整列變按鈕（≥44px），點了看細節；selected 那列加框。
export interface BarItem {
  key: string | number;
  label: ReactNode;
  value: number;
  /** 長條旁顯示的文字（含單位） */
  display: string;
  sub?: ReactNode;
}

export default function CompareBars({
  items,
  selected,
  onSelect,
  label,
}: {
  items: readonly BarItem[];
  selected?: string | number | null;
  onSelect?: (key: string | number) => void;
  label: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={label} className="space-y-1">
      {items.map((it) => {
        const on = selected === it.key;
        const row = (
          <>
            <span className="min-w-0 truncate text-left text-sm font-light text-(--text)">{it.label}</span>
            <span aria-hidden className="relative h-2.5 rounded-sm bg-(--surface)">
              <span className={`absolute inset-y-0 left-0 rounded-sm ${on ? "bg-(--accent)" : "bg-(--accent)/70"}`} style={{ width: `${Math.max(3, (it.value / max) * 100)}%` }} />
            </span>
            <span className="text-right font-mono text-sm text-(--text)">{it.display}</span>
            {it.sub && <span className="col-span-3 text-left text-[11px] font-light text-(--muted)">{it.sub}</span>}
          </>
        );
        const cls = `grid w-full grid-cols-[minmax(4.5rem,8rem)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-sm px-2 py-1.5 ${onSelect ? "min-h-11" : ""}`;
        return (
          <li key={it.key}>
            {onSelect ? (
              <button type="button" aria-pressed={on} onClick={() => onSelect(it.key)} className={`${cls} border transition-colors ${on ? "border-(--accent)" : "border-transparent hover:bg-(--accent-light)/50"}`}>
                {row}
              </button>
            ) : (
              <div className={cls}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

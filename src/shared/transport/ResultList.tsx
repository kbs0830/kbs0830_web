"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

// 結果清單（2026-12-03，parts/18.md §10.2 #7）：同一份 DOM，手機是卡片、桌機（lg）是有表頭的表格排列。
//   - 每列一個 <li>；cells 依 columns 順序排。手機上各格 flex-wrap 由左往右排（放不下自動換行），break 欄位前面強制換行；桌機 grid 對齊成欄。
//   - 欄位名稱：手機在格子前面用小字標（bare 的不標），桌機改成表頭（表頭 aria-hidden，格子裡的欄名留給螢幕閱讀器）。
//   - 可點的東西（車次 → 改查這班）由呼叫端放在 cell 裡（TrainButton）。
//   - initial：一開始只顯示前幾筆，下面「再顯示 N 筆」（結果 30 筆以上時不用滑很久才到下一段）。
// 第一格的文字放最前面：E2E 用 innerText 第一行取「時間」。
export interface Column<R> {
  key: string;
  header: string;
  cell: (r: R) => ReactNode;
  /** 大字主欄（通常是時間）：桌機欄名同樣進表頭 */
  primary?: boolean;
  /** 手機卡片上，這一格前面換行 */
  break?: boolean;
  /** 桌機欄寬（grid track），預設 1fr */
  width?: string;
  align?: "right";
  /** 手機卡片上不顯示欄名（狀態徽章、地點這類自己看得懂的） */
  bare?: boolean;
}

export default function ResultList<R>({
  columns,
  rows,
  rowKey,
  label,
  initial,
  moreLabel,
}: {
  columns: readonly Column<R>[];
  rows: readonly R[];
  rowKey: (r: R) => string | number;
  label: string;
  initial?: number;
  moreLabel?: (n: number) => string;
}) {
  const [all, setAll] = useState(false);
  const tracks = columns.map((c) => c.width ?? "minmax(0,1fr)").join(" ");
  const shown = initial && !all ? rows.slice(0, initial) : rows;
  const rest = rows.length - shown.length;
  return (
    <div className="mt-3">
      <div aria-hidden className="hidden gap-x-4 border-b border-(--border) px-3 pb-2 font-mono text-xs tracking-wide text-(--muted) lg:grid" style={{ gridTemplateColumns: tracks }}>
        {columns.map((c) => (
          <span key={c.key} className={c.align === "right" ? "text-right" : ""}>
            {c.header}
          </span>
        ))}
      </div>
      <ul aria-label={label} className="space-y-2 lg:space-y-0 lg:divide-y lg:divide-(--border)">
        {shown.map((r) => (
          <li
            key={rowKey(r)}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 rounded-sm border border-(--border) bg-(--surface)/40 px-3.5 py-2.5 lg:grid lg:items-center lg:gap-x-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-3 lg:py-2.5 lg:[grid-template-columns:var(--tracks)]"
            style={{ "--tracks": tracks } as CSSProperties}
          >
            {columns.map((c) => (
              <div key={c.key} className={`min-w-0 ${c.break ? "basis-full lg:basis-auto" : ""} ${c.align === "right" ? "lg:text-right" : ""}`}>
                {!c.primary && !c.bare && <span className="mr-1.5 font-mono text-xs text-(--muted) lg:sr-only">{c.header}</span>}
                {c.cell(r)}
              </div>
            ))}
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" data-track="result-more" onClick={() => setAll(true)} className="mt-3 min-h-11 w-full rounded-sm border border-(--border) text-sm font-light text-(--muted) transition-colors hover:border-(--accent) hover:text-(--accent)">
          {moreLabel?.(rest) ?? `+${rest}`}
        </button>
      )}
    </div>
  );
}

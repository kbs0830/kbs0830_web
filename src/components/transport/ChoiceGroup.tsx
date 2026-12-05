"use client";

// 一排互斥選項按鈕（2026-12-03）：星期、方向、平日／假日。按鈕 ≥44px、aria-pressed。
// 標籤用 <p id> ＋ role=group aria-labelledby（E2E 依賴這個結構：#cx-day 後面緊接按鈕的 div）。
export const fieldLabel = "mb-1.5 block text-xs font-mono tracking-wide text-(--muted)";

export default function ChoiceGroup<V extends string | number>({
  id,
  label,
  options,
  value,
  onChange,
  cols,
}: {
  id: string;
  label: string;
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  /** 欄數（預設＝選項數，一排排完） */
  cols?: number;
}) {
  return (
    <div>
      <p id={id} className={fieldLabel}>
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            data-track={`choice-${id}-${o.value}`}
            onClick={() => onChange(o.value)}
            className={`min-h-11 rounded-sm border px-1 text-sm font-light transition-colors ${
              value === o.value ? "border-(--accent) text-(--accent) bg-(--accent-light)" : "border-(--border) text-(--muted) hover:text-(--accent)"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

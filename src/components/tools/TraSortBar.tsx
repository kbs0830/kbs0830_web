"use client";

// 台鐵三個分頁共用的排序列（使用者通則：有清單就要能選排序、遞增／遞減）。手機 ≥44px。
export interface SortOption<K extends string> { key: K; zh: string; en: string }

export default function TraSortBar<K extends string>({ options, value, desc, onChange, en, ascLabel, descLabel }: {
  options: SortOption<K>[];
  value: K;
  desc: boolean;
  onChange: (key: K, desc: boolean) => void;
  en: boolean;
  ascLabel?: [string, string];
  descLabel?: [string, string];
}) {
  const asc = ascLabel ?? ["遞增 ↑", "Ascending ↑"];
  const dsc = descLabel ?? ["遞減 ↓", "Descending ↓"];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={en ? "Sort" : "排序"}>
      <span className="text-xs text-(--muted)">{en ? "Sort by" : "排序"}</span>
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key, value === o.key ? desc : false)}
          className={`min-h-11 rounded-sm border px-3 transition-colors ${value === o.key ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)"}`}>
          {en ? o.en : o.zh}
        </button>
      ))}
      <button type="button" onClick={() => onChange(value, !desc)} className="min-h-11 rounded-sm border border-(--border) px-3 text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors">
        {desc ? (en ? dsc[1] : dsc[0]) : en ? asc[1] : asc[0]}
      </button>
    </div>
  );
}

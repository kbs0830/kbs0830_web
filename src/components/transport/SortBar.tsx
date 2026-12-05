"use client";

// 交通工具共用（2026-12-03 從 thsr/ 搬來，mrt/SortBar 之後也換成這份）。排序切換（2026-12-02，使用者通則：有排名或數字清單的都要能選由高到低、由低到高）：依哪個欄位＋遞增／遞減。按鈕 ≥44px。
export interface SortOption<K extends string> {
  key: K;
  label: string;
}
export default function SortBar<K extends string>({
  options,
  sortKey,
  desc,
  onChange,
  en,
  descLabel,
  ascLabel,
}: {
  options: SortOption<K>[];
  sortKey: K;
  desc: boolean;
  onChange: (key: K, desc: boolean) => void;
  en: boolean;
  /** 遞減／遞增按鈕上的字（預設：大到小／小到大） */
  descLabel?: string;
  ascLabel?: string;
}) {
  const b = "min-h-11 px-3 border rounded-sm text-xs font-light transition-colors";
  const on = "border-(--accent) text-(--accent) bg-(--accent-light)";
  const off = "border-(--border) text-(--muted) hover:text-(--accent)";
  return (
    <div role="group" aria-label={en ? "Sort" : "排序"} className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-(--muted) font-mono tracking-wide mr-1">{en ? "Sort" : "排序"}</span>
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={sortKey === o.key} data-track={`sort-${o.key}`} onClick={() => onChange(o.key, desc)} className={`${b} ${sortKey === o.key ? on : off}`}>
          {o.label}
        </button>
      ))}
      <button type="button" data-track="sort-dir" onClick={() => onChange(sortKey, !desc)} className={`${b} ${off}`}>
        {desc ? `↓ ${descLabel ?? (en ? "High to low" : "大到小")}` : `↑ ${ascLabel ?? (en ? "Low to high" : "小到大")}`}
      </button>
    </div>
  );
}

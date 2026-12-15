"use client";

import type { Locale } from "@/shared/i18n/config";
import type { SortDir, SortState } from "@/shared/client/use-sort";

// 排序列（2026-12-02）：「排序：<欄位 ▼>」下拉 ＋ 方向切換鈕，兩個控制項都 ≥44px（手機好按）。
// 方向鈕文字說明現在是哪個方向（「高 → 低」），按一下反向；每個欄位可以自己指定遞增／遞減的白話（時間用「短 → 長」、日期用「早 → 晚」）。
export type SortOption<K extends string> = {
  key: K;
  label: string;
  /** 遞增的白話，預設「低 → 高」 */
  asc?: string;
  /** 遞減的白話，預設「高 → 低」 */
  desc?: string;
};

// 欄位下拉跟方向鈕共用同一組外觀（2026-12-07，U9：同一排兩個控制項字級、底色、hover 不一致，看起來不是同一組）
const CONTROL = "h-11 min-h-11 rounded-sm border border-(--field-border) bg-(--surface) px-3 py-2 text-base sm:text-sm font-light text-(--text) transition-colors hover:border-(--accent) focus-visible:border-(--accent) outline-hidden";

const T: Record<Locale, { sort: string; asc: string; desc: string; toggle: string }> = {
  "zh-Hant": { sort: "排序", asc: "低 → 高", desc: "高 → 低", toggle: "切換排序方向" },
  en: { sort: "Sort", asc: "Low → high", desc: "High → low", toggle: "Reverse sort order" },
  ja: { sort: "並べ替え", asc: "低い → 高い", desc: "高い → 低い", toggle: "並び順を逆にする" },
};

export default function SortControl<K extends string>({
  options,
  value,
  onChange,
  locale = "zh-Hant",
  className = "",
}: {
  options: readonly SortOption<K>[];
  value: SortState<K>;
  onChange: (next: SortState<K>) => void;
  locale?: Locale;
  className?: string;
}) {
  const t = T[locale];
  const current = options.find((o) => o.key === value.key) ?? options[0];
  const dirText = (o: SortOption<K>, d: SortDir) => (d === "asc" ? (o.asc ?? t.asc) : (o.desc ?? t.desc));
  return (
    <div role="group" aria-label={t.sort} className={`flex flex-wrap items-center gap-2 ${className}`}>
      <label className="flex items-center gap-2 text-xs font-light text-(--muted)">
        <span>{t.sort}</span>
        {options.length === 1 ? (
          <span className="text-sm text-(--text)">{current.label}</span>
        ) : (
          <select
            value={value.key}
            // 換欄位時沿用目前的方向；方向的白話隨欄位變，意思不會反
            onChange={(e) => onChange({ key: e.target.value as K, dir: value.dir })}
            className={CONTROL}
          >
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        )}
      </label>
      <button
        type="button"
        onClick={() => onChange({ key: value.key, dir: value.dir === "asc" ? "desc" : "asc" })}
        aria-label={`${t.toggle}：${dirText(current, value.dir)}`}
        className={`inline-flex items-center gap-2 ${CONTROL}`}
      >
        <span aria-hidden="true" className="font-mono text-xs">{value.dir === "asc" ? "↑" : "↓"}</span>
        <span>{dirText(current, value.dir)}</span>
      </button>
    </div>
  );
}

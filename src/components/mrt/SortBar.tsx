"use client";

import type { SortDir, SortKey } from "@/lib/mrt/data";

// 排序切換：依站號／站名／路線順序，遞增或遞減。按鈕 ≥44px，手機一行放得下。
export default function SortBar({ keyValue, dir, onChange, en }: { keyValue: SortKey; dir: SortDir; onChange: (k: SortKey, d: SortDir) => void; en: boolean }) {
  const keys: { id: SortKey; zh: string; en: string }[] = [
    { id: "code", zh: "站號", en: "Code" },
    { id: "name", zh: "站名", en: "Name" },
  ];
  const btn = (on: boolean) => `min-h-11 px-4 text-base border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent)"}`;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={en ? "Sort" : "排序"}>
      <span className="text-[13px] text-(--muted) font-mono tracking-wide mr-1">{en ? "Sort by" : "排序"}</span>
      {keys.map((k) => (
        <button key={k.id} type="button" aria-pressed={keyValue === k.id} onClick={() => onChange(k.id, dir)} className={btn(keyValue === k.id)}>
          {en ? k.en : k.zh}
        </button>
      ))}
      <button type="button" onClick={() => onChange(keyValue, dir === "asc" ? "desc" : "asc")} className={btn(false)} aria-label={en ? (dir === "asc" ? "Ascending, switch to descending" : "Descending, switch to ascending") : dir === "asc" ? "目前由小到大，按一下改由大到小" : "目前由大到小，按一下改由小到大"}>
        {dir === "asc" ? (en ? "↑ Ascending" : "↑ 小到大") : en ? "↓ Descending" : "↓ 大到小"}
      </button>
    </div>
  );
}

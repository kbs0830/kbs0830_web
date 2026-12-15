"use client";

import { useState } from "react";
import SortControl from "@/shared/ui/SortControl";
import type { SortState } from "@/shared/client/use-sort";
import { LEVEL_LABEL, levelFill, REGIONS, type Summary } from "@/features/japan-visited/lib/model";

// 八地方踏破率（圖說）：一列一個地方，長條＝住過／玩過／路過各占幾縣（跟地圖同一組顏色）。可以照踏破率高→低、低→高，或照地理北→南排。

type Key = "rate" | "geo";
const DEF: SortState<Key> = { key: "rate", dir: "desc" };

export default function VisitedRegions({ s }: { s: Summary }) {
  const [sort, setSort] = useState(DEF);
  const sign = sort.dir === "asc" ? 1 : -1;
  const geo = (k: string) => REGIONS.findIndex((r) => r.key === k);
  const rows = s.regions.toSorted((a, b) => (sort.key === "rate" ? (a.rate - b.rate) * sign || geo(a.region.key) - geo(b.region.key) : (geo(a.region.key) - geo(b.region.key)) * sign));

  return (
    <section aria-labelledby="visited-regions-title">
      <h2 id="visited-regions-title" className="font-serif text-xl text-(--text)">
        八地方踏破率 · Regions
      </h2>
      <SortControl
        className="mt-3"
        options={[
          { key: "rate", label: "踏破率" },
          { key: "geo", label: "地理位置", asc: "北 → 南", desc: "南 → 北" },
        ]}
        value={sort}
        onChange={setSort}
      />
      <ol className="mt-3 divide-y divide-(--border) border-y border-(--border)" aria-label="八地方踏破率" data-testid="visited-regions">
        {rows.map((r) => (
          <li key={r.region.key} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-3 py-2.5 text-sm font-light">
            <span className="text-(--text)">{r.region.zh}</span>
            <span className="flex h-2.5 overflow-hidden rounded-xs bg-(--surface)" aria-hidden="true">
              {([3, 2, 1] as const).map((lv) => r.by[lv] > 0 && <span key={lv} className="h-full" style={{ width: `${(r.by[lv] / r.total) * 100}%`, background: levelFill(lv) }} />)}
            </span>
            <span className={`text-right font-mono text-xs ${r.done ? "text-(--accent)" : "text-(--text)"}`}>
              {r.done ? "制霸" : `${r.visited} / ${r.total}`}
              <span className="sr-only">
                ：{([3, 2, 1] as const).map((lv) => `${LEVEL_LABEL[lv]} ${r.by[lv]}`).join("、")}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

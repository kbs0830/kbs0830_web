"use client";

import { useState } from "react";
import SortBar from "@/components/transport/SortBar";

// 車次系列清單（2026-12-02）：可依系列、班數、停站數排序（預設系列由小到大）。資料由 server 端組好傳進來
export interface SeriesRow {
  key: string;
  order: number;
  count: number;
  minStops: number;
  maxStops: number;
  routes: string;
  restricted: boolean;
}
type K = "series" | "count" | "stops";

export default function SeriesList({ rows, en }: { rows: SeriesRow[]; en: boolean }) {
  const [s, setS] = useState<{ key: K; desc: boolean }>({ key: "series", desc: false });
  const val = (r: SeriesRow) => (s.key === "series" ? r.order : s.key === "count" ? r.count : r.maxStops);
  const sorted = rows.toSorted((a, b) => (val(a) - val(b) || a.order - b.order) * (s.desc ? -1 : 1));
  return (
    <>
      <SortBar
        en={en}
        options={[
          { key: "series", label: en ? "Series" : "系列" },
          { key: "count", label: en ? "Trains" : "班數" },
          { key: "stops", label: en ? "Stops" : "停站數" },
        ]}
        sortKey={s.key}
        desc={s.desc}
        onChange={(key, desc) => setS({ key, desc })}
      />
      <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
        {sorted.map((r) => (
          <li key={r.key} className="py-3">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="w-14 text-lg font-mono text-(--text)">{r.key}</span>
              <span className="text-sm font-light text-(--text)">
                {en ? `${r.count} train${r.count > 1 ? "s" : ""} · ${r.minStops === r.maxStops ? `${r.minStops} stops` : `${r.minStops}–${r.maxStops} stops`}` : `${r.count} 班・${r.minStops === r.maxStops ? `停 ${r.minStops} 站` : `停 ${r.minStops}～${r.maxStops} 站`}`}
              </span>
            </p>
            <p className="mt-0.5 text-xs font-light text-(--muted)">
              {r.routes}
              {r.restricted ? (en ? " · limited-day trains" : "・限定星期行駛") : ""}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

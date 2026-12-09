"use client";

import { useState } from "react";
import SortBar from "@/shared/transport/SortBar";
import type { RankedStation } from "@/features/kaohsiung-transit-live/lib/khh-bike";

// 全市可借排行（多→少／少→多切換）。兩份排行（各取前 N）由伺服器算好傳進來，切換不用再抓資料。
// 少→多：營運中的站很多是 0 輛，所以前 N 名幾乎都是 0；上方說明寫出「共幾站是 0 輛」，不假裝這是一份有意義的名次。
export default function BikeRanking({ desc, asc, emptyCount }: { desc: RankedStation[]; asc: RankedStation[]; emptyCount: number }) {
  const [isDesc, setDesc] = useState(true);
  const rows = isDesc ? desc : asc;
  const max = Math.max(1, ...desc.map((r) => r.rent), ...asc.map((r) => r.rent));
  return (
    <div>
      <SortBar
        options={[{ key: "rent", label: "可借數" }]}
        sortKey="rent"
        desc={isDesc}
        onChange={(_, d) => setDesc(d)}
        en={false}
        descLabel="多到少"
        ascLabel="少到多"
      />
      {!isDesc && <p className="mt-3 text-xs font-light text-(--muted)">營運中的站有 {emptyCount} 站現在是 0 輛，下面只列前 {rows.length} 站（同數字依站名排）。</p>}
      <ol className="mt-4 divide-y divide-(--border) border-y border-(--border)" aria-label={isDesc ? "可借車輛由多到少" : "可借車輛由少到多"}>
        {rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 gap-y-1 py-2.5">
            <span className="font-mono text-xs text-(--muted) tabular-nums">{i + 1}</span>
            <span className="min-w-0 text-sm font-light text-(--text) [overflow-wrap:anywhere]">{r.name}</span>
            <span className="font-mono text-sm text-(--text) tabular-nums">
              {r.rent}
              <span className="text-xs text-(--muted)"> / {r.cap}</span>
            </span>
            <span aria-hidden className="col-start-2 col-end-4 h-1 rounded-full bg-(--border)">
              <span className="block h-full rounded-full bg-(--accent)" style={{ width: `${Math.max(r.rent > 0 ? 3 : 0, (r.rent / max) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs font-light text-(--muted)">數字＝可借輛數 / 車柱數；細條長度＝可借輛數相對全市最多的站。</p>
    </div>
  );
}

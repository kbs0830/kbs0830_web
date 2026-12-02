"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";

// 9 城今天溫度一覽（2026-12-02）：可排序——北→南（依緯度）、現在溫度高→低、低→高（使用者通則：有排名就要能選由高到低／由小到大）。
// 資料與文字都由 server 算好傳進來，這裡只管排序；按鈕每顆 ≥44px。
export type TodayRow = { id: string; name: string; href: Route; lat: number; temp: number | null; label: string; hi: number | null; lo: number | null; diff: number | null };
type Sort = "north" | "hot" | "cold";

export default function JapanTodayTable({ rows, text }: { rows: TodayRow[]; text: { city: string; now: string; hl: string; vs: string; sortLabel: string; north: string; hot: string; cold: string } }) {
  const [sort, setSort] = useState<Sort>("north");
  const val = (r: TodayRow) => r.temp ?? (sort === "hot" ? -99 : 99);
  const sorted = rows.toSorted((a, b) => (sort === "north" ? b.lat - a.lat : sort === "hot" ? val(b) - val(a) : val(a) - val(b)));
  const opts: [Sort, string][] = [["north", text.north], ["hot", text.hot], ["cold", text.cold]];
  return (
    <div>
      <div role="group" aria-label={text.sortLabel} className="mb-3 flex flex-wrap gap-2">
        {opts.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={sort === k}
            onClick={() => setSort(k)}
            className={`flex min-h-11 items-center rounded-sm border px-3 text-sm font-light transition-colors ${sort === k ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent) hover:text-(--accent)"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm font-light">
          <thead>
            <tr className="border-b border-(--border) text-left font-mono text-[11px] tracking-wide text-(--muted)">
              <th className="py-2 pr-3 font-normal">{text.city}</th>
              <th className="py-2 pr-3 font-normal whitespace-nowrap">{text.now}</th>
              <th className="py-2 pr-3 font-normal whitespace-nowrap">{text.hl}</th>
              <th className="py-2 font-normal whitespace-nowrap">{text.vs}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border)">
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="pr-3">
                  <Link href={r.href} className="inline-flex min-h-11 items-center text-(--text) hover:text-(--accent) transition-colors">
                    {r.name}
                  </Link>
                </td>
                <td className="py-2 pr-3 font-mono whitespace-nowrap text-(--text)">
                  {r.temp != null ? (
                    <>
                      {r.temp}°<span className="ml-1 font-sans text-xs text-(--muted)">{r.label}</span>
                    </>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="py-2 pr-3 font-mono whitespace-nowrap text-(--text)">{r.hi != null && r.lo != null ? `${r.hi}° / ${r.lo}°` : "–"}</td>
                <td className="py-2 font-mono whitespace-nowrap text-(--muted)">{r.diff == null ? "–" : r.diff > 0 ? `+${r.diff}°` : r.diff < 0 ? `−${-r.diff}°` : "±0°"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

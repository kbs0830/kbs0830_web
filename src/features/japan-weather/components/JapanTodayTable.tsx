"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";

// 9 城今天溫度一覽（2026-12-02）：可排序——北→南（依緯度）、現在溫度高→低、低→高（使用者通則：有排名就要能選由高到低／由小到大）。
// 資料與文字都由 server 算好傳進來，這裡只管排序；按鈕每顆 ≥44px。
export type TodayRow = { id: string; name: string; href: Route; lat: number; temp: number | null; label: string; hi: number | null; lo: number | null; diff: number | null };
type Sort = "north" | "hot" | "cold";

export default function JapanTodayTable({ rows, text, khTemp = null }: { rows: TodayRow[]; text: { city: string; now: string; hl: string; vs: string; sortLabel: string; north: string; hot: string; cold: string; kh: string }; khTemp?: number | null }) {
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
            className={`flex min-h-11 items-center rounded-sm border px-3 text-sm font-light transition-colors ${sort === k ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent) hover:text-(--accent)"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* 溫度條（2026-12-03，UX 健檢包 C）：每城一條，長度＝現在溫度（同一把尺），直線＝高雄；數字照樣寫出來，不只靠長度 */}
      {(() => {
        const temps = rows.flatMap((r) => (r.temp != null ? [r.temp] : []));
        if (khTemp != null) temps.push(khTemp);
        const lo = Math.min(0, ...temps);
        const hi = Math.max(...temps, lo + 1);
        const at = (t: number) => `${(((t - lo) / (hi - lo)) * 100).toFixed(1)}%`;
        return (
          <div>
            {khTemp != null && (
              <p className="mb-2 flex items-center gap-2 text-xs font-light text-(--muted)">
                <span aria-hidden className="inline-block h-3 w-0.5 bg-(--text)" />
                {text.kh} {khTemp}°
              </p>
            )}
            <ul className="divide-y divide-(--border) border-y border-(--border)">
              {sorted.map((r) => (
                <li key={r.id} className="grid grid-cols-[4.5rem_1fr] items-center gap-x-3 py-1 sm:grid-cols-[6rem_1fr_9rem]">
                  <Link href={r.href} className="inline-flex min-h-11 items-center text-sm text-(--text) transition-colors hover:text-(--accent)">
                    {r.name}
                  </Link>
                  <span className="relative h-3 rounded-full bg-(--surface)" aria-hidden>
                    {r.temp != null && <span className="absolute inset-y-0 left-0 rounded-full bg-(--accent)" style={{ width: at(Math.max(r.temp, lo)), minWidth: "6px" }} />}
                    {khTemp != null && <span className="absolute -inset-y-1 w-0.5 bg-(--text)" style={{ left: at(khTemp) }} />}
                  </span>
                  <span className="col-span-2 pb-1 font-mono text-xs text-(--text) sm:col-span-1 sm:pb-0 sm:text-right">
                    {r.temp != null ? `${r.temp}°` : "–"}
                    <span className="ml-2 font-sans text-(--muted)">{r.label}</span>
                    <span className="ml-2 text-(--muted)">{r.diff == null ? "" : `${text.vs} ${r.diff > 0 ? `+${r.diff}°` : r.diff < 0 ? `−${-r.diff}°` : "±0°"}`}</span>
                    {r.hi != null && r.lo != null && <span className="ml-2 text-(--muted)">{r.hi}°/{r.lo}°</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })()}
    </div>
  );
}

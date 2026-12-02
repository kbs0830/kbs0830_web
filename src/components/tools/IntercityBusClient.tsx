"use client";

import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";

// 西部幹線國道客運的兩個互動小元件（資料都由 server 端算好傳進來，這裡不 import 大檔）：
//  BusPicker：選出發、目的城市 → 一張結果卡（手機第一屏就是這個）
//  DayTimeline：一天 24 小時的發車班數長條圖，平日／假日切換
const selectCls =
  "min-h-11 w-full rounded-sm border border-(--border) bg-(--bg) px-3 text-base font-light text-(--text) outline-hidden focus-visible:border-(--accent) focus-visible:ring-2 focus-visible:ring-(--accent)/30";

export interface PickCity {
  code: string;
  label: string;
}
export interface PickRow {
  wd: number;
  su: number;
  med: string;
  first: string;
  last: string;
  headway: number;
  ops: string[];
}

export function BusPicker({
  cities,
  rows,
  hrefs,
  initialFrom,
  initialTo,
  en,
}: {
  cities: PickCity[];
  rows: Record<string, PickRow>;
  /** "TPE>TXG" → 該城市對頁面網址（沒有頁面的組合沒有這個 key） */
  hrefs: Record<string, string>;
  initialFrom: string;
  initialTo: string;
  en: boolean;
}) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const label = (c: string) => cities.find((x) => x.code === c)?.label ?? c;
  const row = from !== to ? rows[`${from}>${to}`] : undefined;
  const href = hrefs[`${from}>${to}`];
  const swap = () => {
    setFrom(to);
    setTo(from);
  };
  return (
    <div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{en ? "From" : "出發 · From"}</span>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={selectCls}>
            {cities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={swap}
          aria-label={en ? "Swap origin and destination" : "對調出發與目的"}
          className="inline-flex size-11 items-center justify-center rounded-sm border border-(--border) bg-(--surface) text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors"
        >
          <span aria-hidden>⇄</span>
        </button>
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.2em] uppercase text-(--muted) font-mono">{en ? "To" : "目的 · To"}</span>
          <select value={to} onChange={(e) => setTo(e.target.value)} className={selectCls}>
            {cities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div aria-live="polite" className="mt-4 rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
        {from === to ? (
          <p className="text-sm font-light text-(--muted)">{en ? "Pick two different cities." : "請選兩個不同的城市。"}</p>
        ) : row ? (
          <>
            <p className="text-sm font-light text-(--muted)">
              {label(from)} → {label(to)}
            </p>
            <p className="mt-1 text-3xl font-light text-(--text) font-mono tabular-nums">{row.med}</p>
            <p className="text-xs font-light text-(--muted)">{en ? "scheduled travel time (median)" : "表定行車時間（中位數）"}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "Weekday" : "平日"}</dt>
                <dd className="text-lg font-light text-(--text) font-mono tabular-nums">
                  {row.wd}
                  <span className="text-xs text-(--muted)">{en ? "/day" : " 班"}</span>
                </dd>
              </div>
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "Sunday" : "假日"}</dt>
                <dd className="text-lg font-light text-(--text) font-mono tabular-nums">
                  {row.su}
                  <span className="text-xs text-(--muted)">{en ? "/day" : " 班"}</span>
                </dd>
              </div>
              <div className="rounded-sm bg-(--bg) px-2 py-2">
                <dt className="text-[11px] text-(--muted)">{en ? "First–last" : "首末班"}</dt>
                <dd className="text-sm font-light text-(--text) font-mono tabular-nums leading-7">
                  {row.first}–{row.last}
                </dd>
              </div>
            </dl>
            {row.headway > 0 && (
              <p className="mt-3 text-sm font-light text-(--text)">
                {en ? `Roughly every ${row.headway} min between 06:00 and 22:00 on weekdays.` : `平日 06:00–22:00 平均約每 ${row.headway} 分鐘一班。`}
              </p>
            )}
            <p className="mt-1 text-sm font-light text-(--muted) leading-relaxed text-pretty">{row.ops.join(en ? ", " : "、")}</p>
            {href && (
              <Link
                href={href as Route}
                className="mt-3 inline-flex min-h-11 items-center rounded-sm border border-(--accent) px-4 text-sm text-(--accent) hover:bg-(--accent-light) transition-colors"
              >
                {en ? "Timeline and operators →" : "看班次時間軸與業者比較 →"}
              </Link>
            )}
          </>
        ) : (
          <p className="text-sm font-light text-(--text) leading-relaxed text-pretty">
            {en
              ? `No scheduled highway-coach departures from ${label(from)} to ${label(to)} in this data. The tool does not fill the gap with other services.`
              : `這份資料裡沒有 ${label(from)} → ${label(to)} 的國道客運表定班次，不拿別的路線湊數。`}
          </p>
        )}
      </div>
    </div>
  );
}

/** 一天 24 小時每小時發車班數：長條高度＝班數，平日／假日切換 */
export function DayTimeline({ wd, su, en, name }: { wd: number[]; su: number[]; en: boolean; name: string }) {
  const [day, setDay] = useState<"wd" | "su">("wd");
  const hist = day === "wd" ? wd : su;
  const max = Math.max(1, ...wd, ...su);
  const total = hist.reduce((a, b) => a + b, 0);
  const peakH = hist.reduce((best, n, h) => (n > hist[best] ? h : best), 0);
  const tab = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-sm border px-4 text-sm transition-colors ${active ? "border-(--accent) bg-(--accent-light) text-(--text)" : "border-(--border) bg-(--surface) text-(--muted) hover:border-(--accent)"}`;
  return (
    <div>
      <div className="flex gap-2">
        <button type="button" aria-pressed={day === "wd"} onClick={() => setDay("wd")} className={tab(day === "wd")}>
          {en ? "Weekday" : "平日"}
        </button>
        <button type="button" aria-pressed={day === "su"} onClick={() => setDay("su")} className={tab(day === "su")}>
          {en ? "Sunday" : "假日（週日）"}
        </button>
      </div>
      <figure className="mt-3">
        <div
          role="img"
          aria-label={en ? `${name}: departures per hour, ${total} in total, busiest hour ${String(peakH).padStart(2, "0")}:00 with ${hist[peakH]}` : `${name}：每小時發車班數，共 ${total} 班，最密是 ${peakH} 點的 ${hist[peakH]} 班`}
          className="relative flex h-32 items-end gap-0.5 border-b border-(--border) pt-5"
        >
          <span className="absolute left-0 top-0 text-[10px] font-mono text-(--muted)">{max}</span>
          {hist.map((n, h) => (
            <div key={h} className="flex h-full min-w-0 flex-1 items-end">
              <div
                className={`w-full rounded-t-[1px] ${n === hist[peakH] && n > 0 ? "bg-(--accent)" : "bg-(--accent)/55"}`}
                style={{ height: `${(n / max) * 100}%`, minHeight: n > 0 ? 2 : 0 }}
              />
            </div>
          ))}
        </div>
        <div aria-hidden className="mt-1 grid grid-cols-4 text-[10px] font-mono text-(--muted)">
          {[0, 6, 12, 18].map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        <figcaption className="mt-2 text-sm font-light text-(--text)">
          {en
            ? `Busiest hour: ${String(peakH).padStart(2, "0")}:00 with ${hist[peakH]} departures. ${total} in total.`
            : `最密的一小時：${peakH} 點，${hist[peakH]} 班；全天共 ${total} 班。`}
        </figcaption>
      </figure>
    </div>
  );
}

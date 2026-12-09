"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { LEVEL_FILL, LEVEL_TEXT } from "@/features/freeway/components/levels";

// 國 1、國 3 壅塞條（2026-12-06）：一條橫條＝一條路一個方向，左＝北、右＝南（南下北上同一個方向排，兩條才好上下對照），
// 每段的寬度＝路段長度、顏色＝壅塞等級（accent 深淺）。點條上任何位置（或用方向鍵）看那一段的名稱、時速。
// 一開始選的是這條最慢的一段，所以第一眼就有字。bar 做成 slider：鍵盤、讀屏都能用。
export interface BarData {
  label: string;
  dirText: string;
  congested: number;
  segs: { id: string; len: number; level: number | null; speed: number | null; name: string }[];
  ticks: { name: string; pos: number }[];
}

function Bar({ bar }: { bar: BarData }) {
  const total = bar.segs.reduce((a, s) => a + s.len, 0);
  // 預設選最慢的一段（沒有即時資料的不選）
  const slowest = bar.segs.reduce((best, s, i) => (s.speed !== null && (best < 0 || s.speed < (bar.segs[best].speed ?? Infinity)) ? i : best), -1);
  const [picked, setPicked] = useState<number | null>(null);
  const i = picked ?? (slowest >= 0 ? slowest : 0);
  const seg = bar.segs[i];

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * total;
    let acc = 0;
    for (const [k, s] of bar.segs.entries()) {
      acc += s.len;
      if (x < acc) return setPicked(k);
    }
    setPicked(bar.segs.length - 1);
  };
  const key = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setPicked(Math.min(bar.segs.length - 1, Math.max(0, i + d)));
  };
  const detail = seg.speed === null ? `${seg.name}：沒有即時資料` : `${seg.name}：時速 ${seg.speed}・${LEVEL_TEXT[seg.level ?? 1]}`;
  let before = 0;
  for (const s of bar.segs.slice(0, i)) before += s.len;
  const mark = ((before + seg.len / 2) / total) * 100;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-normal text-(--text)">{bar.label}</h3>
        <p className="text-xs font-light text-(--muted) tabular-nums">{bar.congested > 0 ? `${bar.congested} 段壅塞` : "沒有壅塞"}</p>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${bar.label}壅塞條，左右方向鍵換路段`}
        aria-valuemin={1}
        aria-valuemax={bar.segs.length}
        aria-valuenow={i + 1}
        aria-valuetext={detail}
        onPointerDown={at}
        onKeyDown={key}
        className="relative mt-2 flex h-9 cursor-pointer touch-pan-y overflow-hidden rounded-sm border border-(--border) outline-hidden focus-visible:border-(--accent)"
      >
        {bar.segs.map((s) => (
          <div
            key={s.id}
            className="h-full shrink-0"
            style={{ width: `${(s.len / total) * 100}%`, background: s.level ? LEVEL_FILL[s.level] : "transparent", borderRight: "0.5px solid var(--bg)" }}
          />
        ))}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--text)" style={{ left: `${mark}%` }} />
      </div>
      <div className="relative mt-1 h-5" aria-hidden>
        {bar.ticks.map((t, k) => (
          <span
            key={t.name}
            className={`absolute top-0 text-[11px] font-light text-(--muted) whitespace-nowrap ${k === 0 ? "" : k === bar.ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${t.pos}%` }}
          >
            {t.name}
          </span>
        ))}
      </div>
      <p className="min-h-5 text-xs font-light text-(--text)" aria-live="polite">
        {detail}
      </p>
    </div>
  );
}

export default function CorridorBars({ bars }: { bars: BarData[] }) {
  return (
    <div className="space-y-8">
      {bars.map((b) => (
        <Bar key={b.label} bar={b} />
      ))}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-light text-(--muted)" aria-label="顏色說明">
        {[1, 2, 3, 4, 5].map((l) => (
          <span key={l} className="inline-flex items-center gap-1.5">
            <i aria-hidden className="inline-block size-3 rounded-[2px] border border-(--border)" style={{ background: LEVEL_FILL[l] }} />
            {LEVEL_TEXT[l]}
          </span>
        ))}
      </p>
    </div>
  );
}

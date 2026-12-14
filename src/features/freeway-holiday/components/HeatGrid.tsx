"use client";

import type { PointerEvent } from "react";
import { HEAT_FILL } from "@/features/freeway-holiday/lib/routes-ui";
import { BINS } from "@/features/freeway-holiday/lib/downsample";
import { speedLevel } from "@/features/freeway-holiday/lib/view";

// 熱度格（2026-12-14）：一列一個路段（依行車方向由上往下）、一欄 30 分鐘（左 0 點 → 右 24 點），顏色＝時速等級的 --accent 深淺。
// 4000 多格不一格一個 <rect>：同一列相鄰、同等級的格子合成一段，每個等級一條 <path>（HTML 小很多）。
// 點／觸控任一格 → onPick(列, 欄)，父元件顯示那格的時速。鍵盤與讀屏改看下面的排行（同一份數字）。

/** 每個等級一條 path 的 d（座標單位：一格 1×1） */
export function gridPaths(grid: readonly (readonly (number | null)[])[]): Record<number, string> {
  const d: Record<number, string> = { 1: "", 2: "", 3: "", 4: "", 5: "" };
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const v = row[x];
      if (v === null) {
        x++;
        continue;
      }
      const lv = speedLevel(v);
      let w = 1;
      while (x + w < row.length && row[x + w] !== null && speedLevel(row[x + w]!) === lv) w++;
      d[lv] += `M${x} ${y}h${w}v1h-${w}z`;
      x += w;
    }
  });
  return d;
}

/** 格線：每一欄、每一列的分隔線（一條 path） */
export function cellLines(rows: number): string {
  let d = "";
  for (let x = 1; x < BINS; x++) d += `M${x} 0V${rows}`;
  for (let y = 1; y < rows; y++) d += `M0 ${y}H${BINS}`;
  return d;
}

export default function HeatGrid({
  grid,
  landmarks,
  picked,
  onPick,
  label,
}: {
  grid: (number | null)[][];
  landmarks: { name: string; idx: number }[];
  picked: { row: number; col: number } | null;
  onPick: (row: number, col: number) => void;
  label: string;
}) {
  const rows = grid.length;
  const rowPx = Math.max(5, Math.min(22, Math.round(420 / Math.max(1, rows))));
  const paths = gridPaths(grid);
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const col = Math.min(BINS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * BINS)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * rows)));
    onPick(row, col);
  };
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[6rem_minmax(0,1fr)]">
      <div />
      <div className="relative h-4 text-[10px] font-light tabular-nums text-(--muted)" aria-hidden>
        {[0, 6, 12, 18].map((h) => (
          <span key={h} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(h / 24) * 100}%` }}>
            {h}時
          </span>
        ))}
        <span className="absolute right-0">24</span>
      </div>
      <div className="relative text-right text-[11px] font-light text-(--muted)" style={{ height: rows * rowPx }} aria-hidden>
        {/* 每一格的邊界：底色 1px 細線（vector-effect 不跟著縮放，格子再大邊界都是 1px、不糊） */}
        <path d={cellLines(rows)} stroke="var(--bg)" strokeWidth={1} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
        {[6, 12, 18].map((x) => (
          <line key={x} x1={x * 2} x2={x * 2} y1={0} y2={rows} stroke="var(--muted)" strokeOpacity={0.45} strokeWidth={1} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
        ))}
        {landmarks.map((l) => (
          <span key={l.name} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: (l.idx + 1) * rowPx }}>
            {l.name}
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${BINS} ${rows}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
        className="w-full cursor-crosshair touch-manipulation rounded-xs border border-(--border) bg-(--bg)"
        style={{ height: rows * rowPx }}
        onPointerDown={pick}
        data-heat-grid
      >
        {([1, 2, 3, 4, 5] as const).map((lv) => (paths[lv] ? <path key={lv} d={paths[lv]} fill={HEAT_FILL[lv]} shapeRendering="crispEdges" /> : null))}
        {landmarks.map((l) => (
          <line key={l.name} x1={0} x2={BINS} y1={l.idx + 1} y2={l.idx + 1} stroke="var(--muted)" strokeOpacity={0.35} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {picked && <rect x={picked.col} y={picked.row} width={1} height={1} fill="none" stroke="var(--text)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}

"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

// 時空圖（2026-12-03，parts/18.md §10.3）：橫軸＝車站（依里程或站距排），縱軸＝時間（往下越晚），每班車一條斜線。
//   - 兩條線交叉＝兩班車在那個時間、那個位置相遇（對向＝交會、同向＝超車）；線垂直的一段＝停在站內。
//   - 通用格式：stations[].pos（里程或累積站距，遞增）、trains[].points（[站索引, 分鐘]，依行駛順序）。高鐵、台鐵共用。
//   - 互動：點／觸控某條線 → onSelect(id)，那條亮起來、其他變淡；鍵盤：Tab 進到圖上目前那條線，←→↑↓ 換線，Enter／空白鍵 → onActivate（改查這班）。
//     只有一條線在 Tab 順序裡（roving tabindex），不會 Tab 二十幾次才離開圖。
//   - 寬度用 ResizeObserver 量容器，SVG 用實際像素畫（字不會跟著放大縮小）；minWidth 比容器寬時外面要包 ChartFigure scroll。
//   - 顏色：自己這班 --text 粗線、其他 --accent 細線（對向可用虛線）、交會點 --accent 圓點；reduced-motion 時沒有淡入淡出。
export interface TsStation {
  short: string;
  pos: number;
}
export interface TsTrain {
  id: number | string;
  /** 螢幕閱讀器與 tooltip：「1520 次 北上 12:41 交會」 */
  label: string;
  points: readonly (readonly [number, number])[];
  self?: boolean;
  dashed?: boolean;
}
export interface TsEvent {
  /** 位置（同 stations.pos 的單位） */
  pos: number;
  t: number;
  trainId: number | string;
}

const ML = 44; // 左邊時間刻度
const MT = 50; // 上方站名
const MR = 10;
const MB = 10;

export default function TimeSpaceChart({
  stations,
  trains,
  events = [],
  t0,
  t1,
  selected,
  onSelect,
  onActivate,
  fmtTime,
  label,
  verticalLabels = true,
  pxPerMin = 3,
  minWidth = 260,
}: {
  stations: readonly TsStation[];
  trains: readonly TsTrain[];
  events?: readonly TsEvent[];
  t0: number;
  t1: number;
  selected?: number | string | null;
  onSelect?: (id: number | string) => void;
  onActivate?: (id: number | string) => void;
  fmtTime: (min: number) => string;
  /** 整張圖的文字摘要 */
  label: string;
  verticalLabels?: boolean;
  pxPerMin?: number;
  minWidth?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(minWidth);
  const clip = `ts${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(minWidth, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [minWidth]);

  const p0 = stations[0].pos;
  const pN = stations.at(-1)!.pos;
  const x = (p: number) => ML + ((p - p0) / (pN - p0 || 1)) * (w - ML - MR);
  const y = (t: number) => MT + (t - t0) * pxPerMin;
  const h = MT + (t1 - t0) * pxPerMin + MB;
  const step = t1 - t0 > 150 ? 30 : 15;
  const ticks: number[] = [];
  for (let t = Math.ceil(t0 / step) * step; t <= t1; t += step) ticks.push(t);

  const order = trains.toSorted((a, b) => Number(!!b.self) - Number(!!a.self) || a.points[0][1] - b.points[0][1]);
  const focusId = selected ?? order[0]?.id;
  const path = (t: TsTrain) => t.points.map(([s, m], i) => `${i ? "L" : "M"}${x(stations[s].pos).toFixed(1)},${y(m).toFixed(1)}`).join("");
  const dim = selected !== undefined && selected !== null;

  const onKey = (e: KeyboardEvent, id: number | string) => {
    const i = order.findIndex((t) => t.id === id);
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (d) {
      e.preventDefault();
      const next = order[(i + d + order.length) % order.length];
      onSelect?.(next.id);
      box.current?.querySelector<SVGGElement>(`[data-train="${next.id}"]`)?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onActivate?.(id);
    }
  };

  return (
    <div ref={box} style={{ minWidth }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={label} className="block select-none">
        <defs>
          <clipPath id={clip}>
            <rect x={ML - 2} y={MT} width={w - ML - MR + 4} height={h - MT - MB} />
          </clipPath>
        </defs>
        {/* 站的直線與站名 */}
        {stations.map((s, i) => (
          <g key={i} aria-hidden>
            <line x1={x(s.pos)} x2={x(s.pos)} y1={MT - 4} y2={h - MB} className="stroke-(--border)" strokeWidth={1} />
            {verticalLabels ? (
              <text x={x(s.pos)} y={6} className="fill-(--muted) text-[11px] [text-orientation:upright] [writing-mode:vertical-rl]" textAnchor="start">
                {s.short}
              </text>
            ) : (
              <text x={x(s.pos)} y={MT - 10} className="fill-(--muted) font-mono text-[9px]" textAnchor="middle">
                {s.short}
              </text>
            )}
          </g>
        ))}
        {/* 時間刻度 */}
        {ticks.map((t) => (
          <g key={t} aria-hidden>
            <line x1={ML - 4} x2={w - MR} y1={y(t)} y2={y(t)} className="stroke-(--border)" strokeWidth={0.5} strokeDasharray="2 3" />
            <text x={ML - 8} y={y(t) + 3} textAnchor="end" className="fill-(--muted) font-mono text-[10px]">
              {fmtTime(t)}
            </text>
          </g>
        ))}
        <g clipPath={`url(#${clip})`}>
          {order.map((t) => {
            const on = selected === t.id;
            const d = path(t);
            return (
              <g
                key={t.id}
                data-train={t.id}
                role="button"
                tabIndex={t.id === focusId ? 0 : -1}
                aria-label={t.label}
                aria-pressed={on}
                onClick={() => onSelect?.(t.id)}
                onKeyDown={(e) => onKey(e, t.id)}
                className="cursor-pointer outline-hidden [&:focus-visible>path:last-child]:stroke-(--accent) [&:focus-visible>path:last-child]:[stroke-width:4]"
              >
                <title>{t.label}</title>
                {/* 看不見的粗線＝觸控範圍 */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={18} strokeLinejoin="round" pointerEvents="stroke" />
                <path
                  d={d}
                  fill="none"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={t.dashed && !on ? "5 3" : undefined}
                  strokeWidth={on ? 3.5 : t.self ? 3 : 1.5}
                  className={`transition-opacity duration-300 ease-(--ease-ma) motion-reduce:transition-none ${on ? "stroke-(--accent)" : t.self ? "stroke-(--text)" : "stroke-(--accent)"} ${
                    dim && !on && !t.self ? "opacity-20" : t.self || on ? "opacity-100" : "opacity-60"
                  }`}
                />
              </g>
            );
          })}
          {events.map((e, i) => {
            const on = selected === e.trainId;
            return (
              <circle
                key={i}
                aria-hidden
                cx={x(e.pos)}
                cy={y(e.t)}
                r={on ? 6 : 4}
                pointerEvents="none"
                className={`stroke-(--bg) ${on ? "fill-(--accent)" : "fill-(--text)"} ${dim && !on ? "opacity-30" : ""}`}
                strokeWidth={1.5}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}

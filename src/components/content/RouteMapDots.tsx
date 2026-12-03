"use client";

import { useState } from "react";

// /flights 航線圖的機場點（2026-12-03，包 E）：主要機場一直標名字（字放大到手機上 ≥ 12px），
// 其他機場只畫點，點一下（或鍵盤 Enter／空白）才顯示名字，再點一次收起。弧線留在 Server Component（RouteMap），這裡只有點跟標籤。
export type Dot = { code: string; x: number; y: number; name: string; major: boolean; dx: number; dy: number; anchor: "start" | "end" | "middle"; routes: string };

export default function RouteMapDots({ dots }: { dots: Dot[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {dots.map((d) => {
        const shown = d.major || open === d.code;
        const toggle = () => !d.major && setOpen((v) => (v === d.code ? null : d.code));
        return (
          <g
            key={d.code}
            role={d.major ? undefined : "button"}
            tabIndex={d.major ? undefined : 0}
            aria-label={d.major ? undefined : `${d.name}（${d.code}）${d.routes}`}
            aria-pressed={d.major ? undefined : open === d.code}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
              } else if (e.key === "Escape") setOpen(null);
            }}
            className={d.major ? undefined : "cursor-pointer outline-hidden [&:focus-visible>circle:first-child]:stroke-(--accent)"}
          >
            {/* 點擊範圍：看不見的大圓（手機手指點得到） */}
            {!d.major && <circle cx={d.x} cy={d.y} r={14} className="fill-transparent stroke-transparent" strokeWidth={2} />}
            {d.code === "KHH" && <circle cx={d.x} cy={d.y} r={7} className="fill-none stroke-(--accent)" strokeOpacity={0.5} />}
            <circle cx={d.x} cy={d.y} r={d.code === "KHH" ? 3.4 : 2.8} className="fill-(--accent)" />
            {shown && (
              <text x={d.x + d.dx} y={d.y + d.dy} textAnchor={d.anchor} className={`font-mono ${d.major ? "fill-(--muted)" : "fill-(--text)"}`} fontSize={20} paintOrder="stroke" stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round">
                {d.name}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

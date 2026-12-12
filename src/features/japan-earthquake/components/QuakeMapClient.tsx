"use client";

import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import type { QuakeTier } from "@/features/japan-earthquake/lib/guide";
import { TIER_CHIP, TIER_FILL } from "@/features/japan-earthquake/lib/tier-style";

// 震央地圖的互動部分（2026-12-12）：底圖、城市名是伺服器畫好的（base、labels），這裡只管震央圓跟點開的詳細。
// - 點／按：以手指位置為中心 22 CSS px（直徑 44px）內最近的那顆＝選到的；同一個範圍內的其他震央一起列出來（九州那種疊在同一點的才分得開）
// - 鍵盤：地圖只佔一個 Tab 停點（roving tabindex），方向鍵換上一筆／下一筆（新→舊），Enter／空白鍵選，Esc 收起
// - 詳細列在地圖正下方（aria-live），手機上不用捲到下面的清單去找

export interface MapQuake {
  id: string;
  x: number;
  y: number;
  r: number;
  rank: number;
  tier: QuakeTier;
  latest: boolean;
  place: string;
  tw: string;
  jp: string;
  int: string;
  mag: string | null;
  depth: string | null;
  pref: string | null;
  label: string;
}

const REACH_PX = 22; // 點擊判定半徑（CSS px）：直徑 44px
const SHOW = 4; // 一帶很多次時先列幾筆

export default function QuakeMapClient({ width, height, markers, base, labels }: { width: number; height: number; markers: MapQuake[]; base: ReactNode; labels: ReactNode }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<{ id: string; group: string[] } | null>(null);
  const [all, setAll] = useState(false);
  // markers 是新→舊；畫的順序是震度小、舊的先畫，大的、新的疊在上面
  const drawn = markers.toSorted((a, b) => a.rank - b.rank || markers.indexOf(b) - markers.indexOf(a));
  const byId = new Map(markers.map((m) => [m.id, m]));
  const tabStop = sel?.id ?? markers.find((m) => m.latest)?.id ?? markers[0]?.id;

  /** 現在 1 CSS px 等於幾個 SVG 單位（地圖會跟著版面縮放） */
  const unitsPerPx = () => {
    const m = svgRef.current?.getScreenCTM();
    return m && m.a > 0 ? 1 / m.a : 1;
  };

  function select(id: string) {
    const c = byId.get(id);
    if (!c) return;
    const reach = REACH_PX * unitsPerPx();
    // 同一帶：圓心離選到的那顆不到 22px 的都算（新→舊，選到的排第一）
    const near = markers.filter((m) => m.id !== id && Math.hypot(m.x - c.x, m.y - c.y) <= reach).map((m) => m.id);
    setSel({ id, group: [id, ...near] });
    setAll(false);
  }

  function onClick(e: MouseEvent<SVGSVGElement>) {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const reach = REACH_PX / m.a;
    let best: MapQuake | null = null;
    let bestD = Infinity;
    for (const q of markers) {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      // 距離一樣（同一點）時留新的那筆（markers 是新→舊）
      if (d <= Math.max(reach, q.r) && d < bestD) {
        best = q;
        bestD = d;
      }
    }
    if (best) select(best.id);
  }

  function onKey(e: KeyboardEvent<SVGCircleElement>, id: string) {
    const i = markers.findIndex((m) => m.id === id);
    const go = (j: number) => {
      const next = markers[Math.max(0, Math.min(markers.length - 1, j))];
      select(next.id);
      svgRef.current?.querySelector<SVGCircleElement>(`[data-quake="${CSS.escape(next.id)}"]`)?.focus();
    };
    if (e.key === "Enter" || e.key === " ") select(id);
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(markers.length - 1);
    else if (e.key === "Escape") setSel(null);
    else return;
    e.preventDefault();
  }

  const group = sel ? sel.group.map((id) => byId.get(id)).filter((m): m is MapQuake => !!m) : [];
  const inGroup = new Set(sel?.group);
  const list = all ? group : group.slice(0, SHOW);

  return (
    <>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto max-h-[560px] touch-manipulation select-none"
        role="group"
        aria-label={`日本地圖：${markers.length} 個地震的震央。圓越大規模越大，顏色是最大震度；用方向鍵換一個，下面會列出時間、地點、規模`}
        data-testid="quake-map"
        onClick={onClick}
      >
        {base}
        {drawn.map((q) => {
          const on = inGroup.has(q.id);
          return (
            <circle
              key={q.id}
              cx={q.x}
              cy={q.y}
              r={q.r}
              fill={TIER_FILL[q.tier]}
              fillOpacity={on ? 1 : 0.85}
              stroke={on ? "var(--text)" : "var(--bg)"}
              strokeWidth={on ? 2 : 1}
              vectorEffect="non-scaling-stroke"
              role="button"
              tabIndex={q.id === tabStop ? 0 : -1}
              aria-label={q.label}
              data-quake={q.id}
              className="cursor-pointer outline-hidden focus-visible:stroke-(--accent) focus-visible:stroke-3"
              onKeyDown={(e) => onKey(e, q.id)}
            />
          );
        })}
        {markers
          .filter((q) => q.latest)
          .map((q) => (
            <circle key="latest" cx={q.x} cy={q.y} r={q.r + 4} fill="none" stroke="var(--text)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" aria-hidden data-testid="quake-map-latest" />
          ))}
        {labels}
      </svg>
      <div aria-live="polite" className="mt-3 min-h-16" data-testid="quake-map-detail">
        {!sel ? (
          <p className="text-xs text-(--muted) font-light leading-relaxed">點地圖上的圓，看那次地震的時間、地點、規模。</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-(--muted) font-mono tracking-wide">{group.length > 1 ? `這一帶 ${group.length} 次（選到的在最上面，其餘新→舊）` : "選到的地震"}</p>
              <button type="button" onClick={() => setSel(null)} className="min-h-11 min-w-11 -my-2 text-xs text-(--muted) hover:text-(--accent)" aria-label="收起地震詳細">
                收起
              </button>
            </div>
            <ul className="mt-1 divide-y divide-(--border) border-y border-(--border)">
              {list.map((q, i) => (
                <li key={q.id} className={`flex items-center gap-3 py-2.5 ${i === 0 ? "border-l-2 border-l-(--accent) pl-2.5" : "pl-3"}`} data-testid="quake-map-detail-row">
                  <span role="img" aria-label={`震度 ${q.int}`} className={`inline-flex shrink-0 items-center justify-center rounded-sm font-mono min-w-11 h-8 px-1.5 text-sm ${TIER_CHIP[q.tier]}`}>
                    <span aria-hidden>{q.int}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-light text-(--text)">
                      <span lang="ja">{q.place}</span>
                      {q.latest && <span className="ml-2 text-[11px] text-(--muted)">最新</span>}
                    </p>
                    <p className="text-xs text-(--muted) font-light">
                      <span className="font-mono">
                        台灣 {q.tw}（日本 {q.jp}）
                      </span>
                      {[q.mag ? `規模 ${q.mag}` : "規模未發表", q.depth ? `深度${q.depth}` : null, q.pref].filter(Boolean).map((t) => ` · ${t}`)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {group.length > SHOW && !all && (
              <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-11 text-xs text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                再列出其他 {group.length - SHOW} 次
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}

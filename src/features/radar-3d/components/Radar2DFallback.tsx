"use client";

import { useMemo } from "react";
import { VIEW_KM, flightNo, poseAt, trailAt, type Pt, type Shown } from "@/features/radar-3d/lib/radar-3d";
import { coastLines, khhRunway, otherRunways } from "@/features/radar-3d/lib/ground";

// 沒有 WebGL、或訪客設定「減少動態」時的後備畫面：俯視圖＋側視圖（高度剖面）兩張靜態 SVG，每次換資料才重畫，沒有動畫。
// 顏色直接用 CSS 變數（SVG 認得），深淺色自動跟著換。同樣不畫接收器、不畫距離圈。

const ALT_MAX = 40_000;

export default function Radar2DFallback({ shown, index, P, selected, onSelect }: { shown: Shown[]; index: Map<string, Pt[]>; P: number; selected: string | null; onSelect: (id: string | null) => void }) {
  const coast = useMemo(() => coastLines().map((l) => l.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(" ")), []);
  const others = useMemo(() => otherRunways(), []);
  const rwy = useMemo(() => khhRunway(), []);
  const trails = shown.map((s) => {
    const pts = index.get(s.id);
    const pose = pts ? poseAt(pts, P) : null;
    return { s, tr: pts && pose ? trailAt(pts, P, pose) : [] };
  });
  const V = VIEW_KM;
  return (
    <div className="absolute inset-0 flex flex-col gap-2 p-3 sm:p-4">
      <svg viewBox={`${-V} ${-V} ${V * 2} ${V * 2}`} className="min-h-0 w-full flex-1" role="img" aria-label="俯視圖：小港機場周圍的飛機位置與過去 5 分鐘的航跡">
        {Array.from({ length: 13 }, (_, i) => -V + i * 15).map((v) => (
          <g key={v} stroke="var(--border)" strokeWidth={0.25}>
            <line x1={v} y1={-V} x2={v} y2={V} />
            <line x1={-V} y1={v} x2={V} y2={v} />
          </g>
        ))}
        {coast.map((p, i) => <polyline key={i} points={p} fill="none" stroke="var(--muted)" strokeOpacity={0.6} strokeWidth={0.35} />)}
        {others.map((r, i) => <line key={i} x1={r.a[0]} y1={r.a[1]} x2={r.b[0]} y2={r.b[1]} stroke="var(--muted)" strokeWidth={0.6} />)}
        <line x1={rwy.a[0]} y1={rwy.a[1]} x2={rwy.b[0]} y2={rwy.b[1]} stroke="var(--text)" strokeWidth={1} />
        <text x={0} y={4.5} textAnchor="middle" fontSize={3.2} fill="var(--text)" className="font-mono">KHH 小港</text>
        {trails.map(({ s, tr }) => (
          <g key={s.id} opacity={selected && selected !== s.id ? 0.4 : 1}>
            <polyline points={tr.map((q) => `${q.x.toFixed(2)},${q.z.toFixed(2)}`).join(" ")} fill="none" stroke="var(--accent)" strokeOpacity={0.55} strokeWidth={0.5} />
            <circle cx={s.x} cy={s.z} r={selected === s.id ? 1.6 : 1.1} fill="var(--accent)" />
            <text x={s.x + 2} y={s.z + 1} fontSize={2.8} fill="var(--text)" className="font-mono">{flightNo(s)}</text>
            <circle cx={s.x} cy={s.z} r={5} fill="transparent" className="cursor-pointer" onClick={() => onSelect(s.id)} />
          </g>
        ))}
      </svg>
      {/* 側視圖：東西向位置 × 高度，爬升、下滑看斜線 */}
      <svg viewBox={`${-V} 0 ${V * 2} 24`} className="h-20 w-full shrink-0 sm:h-24" preserveAspectRatio="none" role="img" aria-label="側視圖：東西向位置與高度，看得出爬升與下降">
        <line x1={-V} y1={23.5} x2={V} y2={23.5} stroke="var(--border)" strokeWidth={0.3} vectorEffect="non-scaling-stroke" />
        {trails.map(({ s, tr }) => (
          <g key={s.id}>
            <polyline points={tr.map((q) => `${q.x.toFixed(2)},${(23.5 - ((q.alt ?? 0) / ALT_MAX) * 22).toFixed(2)}`).join(" ")} fill="none" stroke="var(--accent)" strokeOpacity={selected && selected !== s.id ? 0.3 : 0.7} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
    </div>
  );
}

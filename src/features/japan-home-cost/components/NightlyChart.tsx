import { useId } from "react";

// 每晚等效成本曲線（2026-12-13）：橫軸一年住幾晚、縱軸每晚成本（日圓）；實線＝年持有成本 ÷ 晚數，水平虛線＝飯店一晚，
// 兩線交叉處標「住超過 N 晚」。純 SVG、顏色用主題變數；曲線超出上緣就裁掉（住 1 晚是天文數字，不讓它把縱軸撐爆）。
const W = 360;
const H = 210;
const L = 44;
const R = 12;
const T = 16;
const B = 30;

function niceMax(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export default function NightlyChart({
  yearCost,
  nights,
  hotel,
  breakEven,
  title,
  hotelLabel,
  youLabel,
  breakLabel,
  axisY,
  axisX,
}: {
  yearCost: number;
  nights: number;
  hotel: number;
  breakEven: number | null;
  title: string;
  hotelLabel: string;
  youLabel: string;
  breakLabel: (n: number) => string;
  axisY: (v: number) => string;
  axisX: (n: number) => string;
}) {
  const clipId = useId();
  const cost = Number.isFinite(yearCost) && yearCost > 0 ? yearCost : 0;
  const hp = Number.isFinite(hotel) && hotel > 0 ? hotel : 0;
  const nt = Math.min(365, Math.max(0, Math.floor(nights)));
  const showBreak = breakEven !== null && breakEven >= 1 && breakEven < 365;
  const xMax = Math.min(365, Math.max(60, Math.ceil(Math.max(nt, showBreak ? breakEven : 0) * 1.6 / 10) * 10));
  const yMax = niceMax(hp > 0 ? hp * 2.5 : cost / Math.max(nt, xMax / 4, 1));
  const x = (n: number) => L + ((W - L - R) * n) / xMax;
  const y = (v: number) => T + (H - T - B) * (1 - v / yMax);
  const pts = Array.from({ length: 90 }, (_, i) => 1 + ((xMax - 1) * i) / 89);
  const path = pts.map((n, i) => `${i ? "L" : "M"}${x(n).toFixed(1)},${y(cost / n).toFixed(1)}`).join("");
  const per = nt > 0 ? cost / nt : null;
  const ticks = [0, 0.5, 1].map((f) => Math.round(xMax * f));
  return (
    <figure className="space-y-2" data-testid="nightly-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full h-auto overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <rect x={L} y={T} width={W - L - R} height={H - T - B} />
          </clipPath>
        </defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(yMax * f)} y2={y(yMax * f)} stroke="var(--border)" strokeWidth={1} />
            <text x={L - 6} y={y(yMax * f) + 4} textAnchor="end" fontSize={10} fill="var(--muted)" className="font-mono">
              {axisY(yMax * f)}
            </text>
          </g>
        ))}
        {ticks.map((n, i) => (
          <text key={n} x={x(n)} y={H - 10} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"} fontSize={10} fill="var(--muted)" className="font-mono">
            {axisX(n)}
          </text>
        ))}
        {hp > 0 && (
          <g data-testid="nightly-hotel-line">
            <line x1={L} x2={W - R} y1={y(hp)} y2={y(hp)} stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={W - R} y={y(hp) - 5} textAnchor="end" fontSize={10} fill="var(--muted)" className="font-mono">
              {hotelLabel}
            </text>
          </g>
        )}
        {cost > 0 && <path d={path} clipPath={`url(#${clipId})`} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" data-testid="nightly-curve" />}
        {showBreak && hp > 0 && (
          <g data-testid="nightly-break">
            <line x1={x(breakEven)} x2={x(breakEven)} y1={T} y2={H - B} stroke="var(--accent)" strokeWidth={1} strokeOpacity={0.4} strokeDasharray="2 3" />
            <circle cx={x(breakEven)} cy={y(hp)} r={4.5} fill="var(--bg)" stroke="var(--accent)" strokeWidth={2} />
            <text x={x(breakEven) + (x(breakEven) > W * 0.65 ? -6 : 6)} y={T + 10} textAnchor={x(breakEven) > W * 0.65 ? "end" : "start"} fontSize={10} fill="var(--accent)" className="font-mono">
              {breakLabel(breakEven)}
            </text>
          </g>
        )}
        {per !== null && nt >= 1 && (
          <g data-testid="nightly-you">
            <circle cx={x(nt)} cy={Math.max(T, y(per))} r={5} fill="var(--accent)" />
            <text x={x(nt) + (x(nt) > W * 0.7 ? -8 : 8)} y={Math.max(T, y(per)) - 8} textAnchor={x(nt) > W * 0.7 ? "end" : "start"} fontSize={10} fill="var(--text)" className="font-mono">
              {youLabel}
            </text>
          </g>
        )}
      </svg>
    </figure>
  );
}

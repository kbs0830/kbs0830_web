import type { Scenario } from "@/features/japan-home-cost/lib/calc";
import { SCENARIOS } from "@/features/japan-home-cost/lib/calc";

// 10 年累計持有成本折線（2026-12-10，日本買房試算）：三個修繕積立金情境各一條，選中的用強調色實線，其他兩條灰色虛線。
// 純 SVG、顏色全用主題變數（深色模式自動跟上）；選第幾年用頁面上的滑桿，這裡畫一條直線標出來。前 5 年三條線重疊是正常的（第 6 年起才分開）。
const W = 360;
const H = 200;
const L = 48;
const R = 12;
const T = 12;
const B = 28;

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export default function TenYearChart({
  data,
  active,
  year,
  labels,
  title,
  yearLabel,
  axis,
}: {
  data: Record<Scenario, number[]>;
  active: Scenario;
  year: number;
  labels: Record<Scenario, string>;
  title: string;
  yearLabel: (n: number) => string;
  axis: (v: number) => string;
}) {
  const n = data.flat.length;
  const max = niceMax(Math.max(...SCENARIOS.flatMap((s) => data[s])));
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(n - 1, 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const order = [...SCENARIOS.filter((s) => s !== active), active]; // 選中的畫在最上面
  const sel = Math.min(Math.max(year, 1), n) - 1;
  const desc = SCENARIOS.map((s) => `${labels[s]} ${axis(data[s][n - 1])}`).join(", ");
  return (
    <figure className="space-y-2" data-testid="ten-year-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${desc}`} className="w-full h-auto overflow-visible">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} stroke="var(--border)" strokeWidth={1} />
            <text x={L - 6} y={y(max * f) + 4} textAnchor="end" fontSize={10} fill="var(--muted)" className="font-mono">
              {axis(max * f)}
            </text>
          </g>
        ))}
        {Array.from({ length: n }, (_, i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill={i === sel ? "var(--accent)" : "var(--muted)"} className="font-mono">
            {i + 1}
          </text>
        ))}
        <line x1={x(sel)} x2={x(sel)} y1={T} y2={H - B} stroke="var(--accent)" strokeWidth={1} strokeOpacity={0.35} />
        {order.map((s) => (
          <path
            key={s}
            d={path(data[s])}
            fill="none"
            stroke={s === active ? "var(--accent)" : "var(--muted)"}
            strokeWidth={s === active ? 2.5 : 1.25}
            strokeDasharray={s === active ? undefined : "4 3"}
            strokeLinejoin="round"
            data-scenario={s}
          />
        ))}
        <circle cx={x(sel)} cy={y(data[active][sel])} r={4.5} fill="var(--bg)" stroke="var(--accent)" strokeWidth={2} />
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-light text-(--muted)">
        {SCENARIOS.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" x2="18" y1="3" y2="3" stroke={s === active ? "var(--accent)" : "var(--muted)"} strokeWidth={s === active ? 2.5 : 1.25} strokeDasharray={s === active ? undefined : "4 3"} />
            </svg>
            {labels[s]}
          </span>
        ))}
        <span>{yearLabel(year)}</span>
      </figcaption>
    </figure>
  );
}

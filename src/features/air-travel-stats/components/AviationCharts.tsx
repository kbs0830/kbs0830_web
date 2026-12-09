import type { ReactNode } from "react";
import { nf } from "@/shared/format";
import { data, indexSeries, monthsOfYear } from "@/features/air-travel-stats/lib/aviation-stats";

// 台日航空旅客統計的兩張折線圖（Server Component、純 SVG、零 JS；風格跟 shared/ui/StatCharts.tsx 一致）。
// 強調色只給「今年」或「訪日台灣旅客」那一條，其餘用文字色、灰色與虛線區分，不另外引進顏色。
// viewBox 用 360 寬：手機（約 340px）幾乎 1:1，字不會縮到看不清；桌機用 max-w 限制，不放大成一大片。

const W = 360;
const H = 230;
const M = { top: 14, right: 66, bottom: 24, left: 34 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

type Tone = "accent" | "text" | "muted";
interface Series {
  key: string;
  label: string;
  tone: Tone;
  dash?: boolean;
  values: (number | null)[];
  /** 資料點的 hover 說明（跟 values 等長） */
  titles: string[];
  /** 線尾端的標籤；不給就用 label */
  endLabel?: string;
}

const stroke: Record<Tone, { stroke: string; width: number; opacity: number }> = {
  accent: { stroke: "var(--accent)", width: 2, opacity: 1 },
  text: { stroke: "var(--text)", width: 1.25, opacity: 0.75 },
  muted: { stroke: "var(--muted)", width: 1.25, opacity: 0.7 },
};

function LineChart({
  series,
  xLabels,
  yMax,
  yTicks,
  yLabel,
  refLine,
  label,
  caption,
}: {
  series: Series[];
  /** x 軸每一格的標籤（空字串＝不顯示） */
  xLabels: string[];
  yMax: number;
  yTicks: number[];
  yLabel: (v: number) => string;
  /** 水平參考線（例：指數 100） */
  refLine?: number;
  label: string;
  caption: ReactNode;
}) {
  const n = xLabels.length;
  const x = (i: number) => M.left + (n === 1 ? PW / 2 : (i / (n - 1)) * PW);
  const y = (v: number) => M.top + PH - (v / yMax) * PH;

  // 線尾端的標籤：依高度排序、至少隔 11px，不然兩條靠近的線標籤會疊在一起
  const ends = series
    .map((s) => {
      let last = -1;
      s.values.forEach((v, i) => {
        if (v !== null) last = i;
      });
      return last < 0 ? null : { s, i: last, y: y(s.values[last] as number) };
    })
    .filter((e): e is { s: Series; i: number; y: number } => e !== null)
    .toSorted((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 11) ends[k].y = ends[k - 1].y + 11;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl h-auto" role="img" aria-label={label}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + PW} y1={y(t)} y2={y(t)} style={{ stroke: "var(--border)" }} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <text x={M.left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} className="font-mono" style={{ fill: "var(--muted)" }}>
              {yLabel(t)}
            </text>
          </g>
        ))}
        {refLine !== undefined && (
          <line x1={M.left} x2={M.left + PW} y1={y(refLine)} y2={y(refLine)} style={{ stroke: "var(--muted)" }} strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        )}
        {xLabels.map((t, i) =>
          t ? (
            <text key={i} x={x(i)} y={H - 7} textAnchor="middle" fontSize={10} className="font-mono" style={{ fill: "var(--muted)" }}>
              {t}
            </text>
          ) : null,
        )}

        {series.map((s) => {
          const st = stroke[s.tone];
          // null 的地方斷線（還沒到的月份不補 0）
          const segs: string[] = [];
          let cur = "";
          s.values.forEach((v, i) => {
            if (v === null) {
              if (cur) segs.push(cur);
              cur = "";
            } else cur += `${cur ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
          });
          if (cur) segs.push(cur);
          return (
            <g key={s.key}>
              {segs.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeWidth={st.width}
                  strokeDasharray={s.dash ? "4 3" : undefined}
                  opacity={st.opacity}
                  style={{ stroke: st.stroke }}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {s.values.map((v, i) =>
                v === null ? null : (
                  <circle key={i} cx={x(i)} cy={y(v)} r={6} fill="transparent">
                    <title>{s.titles[i]}</title>
                  </circle>
                ),
              )}
            </g>
          );
        })}

        {ends.map(({ s, i, y: ly }) => {
          const st = stroke[s.tone];
          return (
            <g key={s.key}>
              <circle cx={x(i)} cy={y(s.values[i] as number)} r={2.5} style={{ fill: st.stroke }} opacity={st.opacity} />
              <text x={x(i) + 7} y={ly + 3.5} fontSize={10.5} style={{ fill: s.tone === "accent" ? "var(--accent)" : "var(--text)" }} opacity={s.tone === "muted" ? 0.75 : 1}>
                {s.endLabel ?? s.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-[11px] text-(--muted) font-light leading-relaxed mt-2">{caption}</figcaption>
    </figure>
  );
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const wan = (v: number) => `${Math.round(v / 10000)}`;

/** 圖 1：每個月有多少台灣旅客到日本（2019、2024、2025、2026 疊在一起） */
export function JapanMonthlyChart({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "en" }) {
  const en = locale === "en";
  const years: { year: number; tone: Tone; dash?: boolean }[] = [
    { year: 2019, tone: "muted", dash: true },
    { year: 2024, tone: "muted" },
    { year: 2025, tone: "text" },
    { year: 2026, tone: "accent" },
  ];
  const series: Series[] = years.map(({ year, tone, dash }) => {
    const values = monthsOfYear(data.japan.taiwan, year);
    return {
      key: String(year),
      label: String(year),
      tone,
      dash,
      values,
      titles: values.map((v, i) => (en ? `${MONTHS_EN[i]} ${year}: ${v === null ? "—" : nf.format(v)} visitors` : `${year} 年 ${i + 1} 月：${v === null ? "—" : nf.format(v)} 人`)),
    };
  });
  return (
    <LineChart
      series={series}
      xLabels={["1", "", "3", "", "5", "", "7", "", "9", "", "11", ""]}
      yMax={80_0000}
      yTicks={[0, 20_0000, 40_0000, 60_0000, 80_0000]}
      yLabel={wan}
      label={en ? "Monthly Taiwanese visitors to Japan, 2019 vs 2024, 2025 and 2026" : "每月訪日台灣旅客人數，2019、2024、2025、2026 年比較"}
      caption={en ? "Vertical axis: ten thousands of people; horizontal axis: month. The dashed line is 2019, before the pandemic. Source: Japan National Tourism Organization (JNTO)." : "縱軸：萬人；橫軸：月份。虛線是疫情前的 2019 年。資料：日本政府観光局（JNTO）。"}
    />
  );
}

/** 圖 2：以 2019 年為 100，訪日台灣旅客 vs 台灣機場國際＋兩岸旅客，各自回來了多少 */
export function RecoveryIndexChart({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "en" }) {
  const en = locale === "en";
  const pts = indexSeries(2016);
  const years = pts.map((p) => p.year);
  const fmt = (v: number | null) => (v === null ? "—" : v.toFixed(0));
  const series: Series[] = [
    {
      key: "japan",
      label: en ? "Taiwanese to Japan" : "訪日台灣",
      tone: "accent",
      values: pts.map((p) => p.japan),
      titles: pts.map((p) => (en ? `${p.year} Taiwanese visitors to Japan: ${fmt(p.japan)}% of 2019` : `${p.year} 年 訪日台灣旅客：2019 年的 ${fmt(p.japan)}%`)),
      endLabel: `${en ? "Japan" : "訪日"} ${fmt(pts.at(-1)?.japan ?? null)}`,
    },
    {
      key: "taiwan",
      label: en ? "Taiwan airports" : "台灣機場",
      tone: "text",
      values: pts.map((p) => p.taiwan),
      titles: pts.map((p) => (en ? `${p.year} Taiwan airports, international + cross-strait: ${fmt(p.taiwan)}% of 2019` : `${p.year} 年 台灣機場國際＋兩岸旅客：2019 年的 ${fmt(p.taiwan)}%`)),
      endLabel: `${en ? "Airports" : "機場"} ${fmt(pts.at(-1)?.taiwan ?? null)}`,
    },
  ];
  return (
    <LineChart
      series={series}
      xLabels={years.map((yr) => (yr % 3 === 0 ? String(yr) : ""))}
      yMax={160}
      yTicks={[0, 50, 100, 150]}
      yLabel={(v) => String(v)}
      refLine={100}
      label={en ? "Index with 2019 = 100: Taiwanese visitors to Japan vs international and cross-strait passengers at Taiwan's airports, 2016 to 2025" : "2019 年為 100 的指數：訪日台灣旅客與台灣機場國際加兩岸旅客，2016 到 2025 年"}
      caption={
        en ? (
          <>
            2019 = 100 (dashed line). <span style={{ color: "var(--accent)" }}>Blue line</span>: Taiwanese nationals visiting Japan (JNTO); black line: international and cross-strait passengers at Taiwan&apos;s airports (CAA; arrivals, departures and transit all count).
          </>
        ) : (
          <>
            2019 年 = 100（虛線）。<span style={{ color: "var(--accent)" }}>藍線</span>：台灣國籍旅客到日本（JNTO）；黑線：台灣各機場的國際＋兩岸航線旅客（民航局，進出境與過境都算）。
          </>
        )
      }
    />
  );
}

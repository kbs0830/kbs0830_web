"use client";

import CardDownload from "@/shared/tool-kit/CardDownload";
import { SITE_URL } from "@/shared/site/site";
import { BINS } from "@/features/freeway-holiday/lib/downsample";
import { cellLines, gridPaths } from "@/features/freeway-holiday/components/HeatGrid";

// 分享卡（2026-12-14）：選到的那一天做成一張 4:5 圖（1080×1350 PNG），下載後可以直接貼。
// 圖卡會被畫成 PNG（抓不到網頁 CSS 變數與字型），所以顏色寫死淺色主題的值、字型用系統字（同 jpy 的 YenCard）。
// 等級色＝淺色主題下 routes-ui.ts HEAT_FILL 的近似值（--accent 跟 --bg、--text 混色）。
const W = 540;
const H = 675;
const FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif";
const MONO = "ui-monospace,'Cascadia Mono','Courier New',monospace";
const FILL: Record<number, string> = { 1: "#eeece8", 2: "#d6dee8", 3: "#a3b6cc", 4: "#4f7099", 5: "#26466b" };
const host = SITE_URL.replace(/^https?:\/\//, "");

export default function ShareCard({
  title,
  headline,
  sub,
  grid,
  file,
  years,
}: {
  title: string;
  headline: string;
  sub: string;
  grid: (number | null)[][];
  file: string;
  years: string;
}) {
  const paths = gridPaths(grid);
  const gx = 40;
  const gy = 210;
  const gw = W - 80;
  const gh = 330;
  return (
    <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,320px)_1fr]">
      <svg id="freeway-holiday-card" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`分享卡：${title}，${headline}`} className="w-full max-w-80 rounded-sm border border-(--border)">
        <rect width={W} height={H} fill="#fafaf8" />
        <text x={gx} y="62" fontFamily={MONO} fontSize="12" letterSpacing="3" fill="#6b6b6b">
          FREEWAY HOLIDAY · 國道連假塞車時光機
        </text>
        <text x={gx} y="106" fontFamily={FONT} fontSize="28" fill="#1a1a1a">
          {title}
        </text>
        <text x={gx} y="148" fontFamily={FONT} fontSize="21" fill="#2d5a8e">
          {headline}
        </text>
        <text x={gx} y="180" fontFamily={FONT} fontSize="13" fill="#6b6b6b">
          {sub}
        </text>
        <rect x={gx} y={gy} width={gw} height={gh} fill="#ffffff" stroke="#e0ddd8" />
        <g transform={`translate(${gx} ${gy}) scale(${gw / BINS} ${gh / Math.max(1, grid.length)})`}>
          {([1, 2, 3, 4, 5] as const).map((lv) => (paths[lv] ? <path key={lv} d={paths[lv]} fill={FILL[lv]} shapeRendering="crispEdges" /> : null))}
          <path d={cellLines(grid.length)} stroke="#fafaf8" strokeWidth={0.6} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
        </g>
        {[0, 6, 12, 18, 24].map((h) => (
          <text key={h} x={gx + (gw * h) / 24} y={gy + gh + 18} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"} fontFamily={MONO} fontSize="11" fill="#6b6b6b">
            {h}時
          </text>
        ))}
        {[1, 2, 3, 4, 5].map((lv, i) => (
          <g key={lv} transform={`translate(${gx + i * 62} ${gy + gh + 36})`}>
            <rect width="14" height="10" fill={FILL[lv]} />
            <text x="19" y="9" fontFamily={FONT} fontSize="10" fill="#6b6b6b">
              {["80↑", "60–79", "40–59", "25–39", "<25"][i]}
            </text>
          </g>
        ))}
        <text x={gx} y={H - 50} fontFamily={FONT} fontSize="11" fill="#6b6b6b">
          {years} 年實測，不是預報・資料：交通部高速公路局「交通資料庫」
        </text>
        <text x={gx} y={H - 30} fontFamily={MONO} fontSize="12" fill="#2d5a8e">
          {host}/tools/freeway-holiday
        </text>
      </svg>
      <div className="text-sm font-light leading-relaxed text-(--muted) text-pretty">
        <p>把現在選的這一天存成一張圖，傳給要一起出門的人：哪個時段、哪一段最塞，一眼看得出來。</p>
        <div className="mt-4">
          <CardDownload svgId="freeway-holiday-card" file={file} width={1080} height={1350} />
        </div>
      </div>
    </div>
  );
}

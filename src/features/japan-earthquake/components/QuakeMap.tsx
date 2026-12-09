import { JP_POINTS } from "@/features/japan-earthquake/lib/jp-points";
import { tierOf } from "@/features/japan-earthquake/lib/guide";
import { intensityLabel, intensityRank, type Quake } from "@/features/japan-earthquake/lib/parse";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";

// 震央地圖（2026-12-08）：Server Component、零 JS 的 SVG。沒有海岸線底圖，日本的形狀用機場位置的淡點排出來（跟 /flights 航線圖同一個語言）；
// 圓＝震央，越大＝規模越大，顏色＝最大震度三段（1–2 灰、3–4 主色、5 弱以上 --warn）；最新一筆多一圈外框。
// 等距圓柱投影＋中間緯度的經度縮放（跟 RouteMap 一樣），北緯 24–46、東經 122.5–149：與那國島到宗谷岬都在圖裡。

const B = { west: 122.5, east: 149, north: 46, south: 24 };
const S = 18; // px／緯度
const COS = Math.cos((35 * Math.PI) / 180);
const W = Math.round((B.east - B.west) * S * COS);
const H = (B.north - B.south) * S;
const xy = (lat: number, lon: number) => ({ x: (lon - B.west) * S * COS, y: (B.north - lat) * S });
const inside = (lat: number, lon: number) => lat >= B.south && lat <= B.north && lon >= B.west && lon <= B.east;

// 參考用的城市名（旅客最常去的幾個；座標來自天氣頁的城市表）
const LABEL_IDS = ["sapporo", "sendai", "tokyo", "osaka", "fk", "naha"] as const;
const LABEL_POS: Record<(typeof LABEL_IDS)[number], { dx: number; dy: number; anchor: "start" | "end" }> = {
  sapporo: { dx: -6, dy: 4, anchor: "end" },
  sendai: { dx: 6, dy: 4, anchor: "start" },
  tokyo: { dx: 6, dy: 12, anchor: "start" },
  osaka: { dx: -6, dy: 12, anchor: "end" },
  fk: { dx: -6, dy: -4, anchor: "end" },
  naha: { dx: 6, dy: 4, anchor: "start" },
};

const radius = (mag: number | null) => 3 + Math.max(0, (mag ?? 3) - 2) * 2.2; // M2 → 3px、M5 → 9.6px、M7 → 14px
const FILL = { light: "var(--muted)", felt: "var(--accent)", strong: "var(--warn)" } as const;
const OPACITY = { light: 0.35, felt: 0.6, strong: 0.75 } as const; // 沒有外框之後填色稍微加深，淺點才看得到

export default function QuakeMap({ quakes, latestId }: { quakes: Quake[]; latestId?: string }) {
  const shown = quakes.filter((q) => q.lat !== null && q.lon !== null && inside(q.lat, q.lon));
  // 小的、舊的先畫，大震度、最新的疊在上面
  const order = shown.toSorted((a, b) => intensityRank(a.maxInt) - intensityRank(b.maxInt) || Date.parse(a.at) - Date.parse(b.at));
  const latest = shown.find((q) => q.id === latestId);
  const outside = quakes.length - shown.length;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[520px]" role="img" aria-labelledby="quake-map-title" data-testid="quake-map">
        <title id="quake-map-title">{`日本地圖：${shown.length} 個地震的震央，圓越大規模越大，顏色是最大震度`}</title>
        {JP_POINTS.map(([lat, lon]) => {
          const p = xy(lat, lon);
          return <circle key={`${lat},${lon}`} cx={p.x} cy={p.y} r={1.6} fill="var(--muted)" opacity={0.35} />;
        })}
        {order.map((q) => {
          const p = xy(q.lat!, q.lon!);
          const t = tierOf(q.maxInt);
          return (
            // 一般的點不畫外框（Gemini 意見：每顆都有框就分不出哪顆是「最新」），只有最新一筆多一圈
            <circle key={q.id} cx={p.x} cy={p.y} r={radius(q.mag)} fill={FILL[t]} fillOpacity={OPACITY[t]} data-quake={q.id}>
              <title>{`${q.place ?? "震央調查中"}　震度 ${intensityLabel(q.maxInt)}${q.mag !== null ? `　M${q.mag.toFixed(1)}` : ""}`}</title>
            </circle>
          );
        })}
        {latest && (() => {
          const p = xy(latest.lat!, latest.lon!);
          return <circle cx={p.x} cy={p.y} r={radius(latest.mag) + 4} fill="none" stroke="var(--text)" strokeWidth={1.2} data-testid="quake-map-latest" />;
        })()}
        {/* 城市名最後畫、帶底色描邊：震央圓疊在城市上時字還讀得到 */}
        {LABEL_IDS.map((id) => {
          const c = JP_WEATHER_CITIES.find((x) => x.id === id);
          if (!c) return null;
          const p = xy(c.lat, c.lon);
          const pos = LABEL_POS[id];
          return (
            <text key={id} x={p.x + pos.dx} y={p.y + pos.dy} textAnchor={pos.anchor} fontSize={11} fill="var(--muted)" stroke="var(--bg)" strokeWidth={3} paintOrder="stroke" className="font-sans">
              {c.zh}
            </text>
          );
        })}
      </svg>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-(--muted) font-light">
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--muted)" fillOpacity={0.5} /></svg>震度 1–2
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--accent)" fillOpacity={0.6} /></svg>震度 3–4
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--warn)" fillOpacity={0.75} /></svg>震度 5 弱以上
        </span>
        <span>圓越大，規模越大；外框＝最新一筆</span>
        {outside > 0 && <span>（另有 {outside} 筆震央在圖外或還沒發表）</span>}
      </figcaption>
    </figure>
  );
}

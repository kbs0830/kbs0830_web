import { MAIN_LAND, RYUKYU_LAND, type Ring } from "@/features/japan-earthquake/lib/jp-outline";
import { tierOf } from "@/features/japan-earthquake/lib/guide";
import { depthText, intensityLabel, intensityRank, jstText, type Quake } from "@/features/japan-earthquake/lib/parse";
import { TIER_FILL } from "@/features/japan-earthquake/lib/tier-style";
import QuakeMapClient, { type MapQuake } from "@/features/japan-earthquake/components/QuakeMapClient";
import { twDateTime } from "@/shared/format";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";

// 震央地圖（2026-12-08；2026-12-12 依手機訪客回饋改版：「地圖幾乎看不到日本…左半邊整片黑，九州的點擠成一團，點震央也完全沒反應」）。
// - 底圖：手工簡化的海岸線（lib/jp-outline.ts），陸地淡色填滿＋--muted 細框線（框線對海＝背景 ≥3:1，深淺色都是）
// - 取景：主框只框本州、北海道、九州、四國（加上這次要畫的震央）；奄美以南放左上角的小框（同比例尺，日本地圖常見的擺法）。
//   原本北緯 24–46、東經 122.5–149 一整塊，西邊 6 度只有海跟幾個小島，手機上日本只佔一半寬
// - 圓＝震央，面積跟規模走、點多時整體縮小；每顆有背景色細邊，疊在一起也分得出輪廓；最新一筆多一圈外框
// - 點圓（或鍵盤 Tab 進地圖後用方向鍵）在地圖下面列出那一帶的地震：時間、地點、規模、最大震度（QuakeMapClient）
// 等距圓柱投影＋北緯 37 度的經度縮放（跟 RouteMap 一樣）。

const S = 24; // 1 緯度幾個單位（手機 390px 寬時 1 單位約 1 CSS px）
const COS = Math.cos((37 * Math.PI) / 180);
const PAD = 0.45; // 震央離框邊至少留幾度
const GAP = 6; // 小框離主框邊緣（單位）

interface Bounds {
  west: number;
  east: number;
  north: number;
  south: number;
}
/** 主框固定包住的範圍：北海道宗谷岬到屋久島 */
const MAIN: Bounds = { west: 128.5, east: 146.0, north: 45.75, south: 30.0 };
/** 小框固定包住的範圍：奄美大島到與那國島 */
const RYUKYU: Bounds = { west: 122.75, east: 130.0, north: 28.75, south: 24.0 };
/** 圖上畫得到的震央（跟改版前一樣：與那國島到宗谷岬；更遠的寫在圖說） */
const ACCEPT: Bounds = { west: 122.5, east: 149, north: 46, south: 24 };

const within = (b: Bounds, lat: number, lon: number) => lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east;
const isRyukyu = (lat: number, lon: number) => lat < 30 && lon < 132; // 吐噶喇、奄美、沖繩、先島的震央放小框

function extend(b: Bounds, pts: { lat: number; lon: number }[], pad = PAD): Bounds {
  return pts.reduce(
    (a, p) => ({ west: Math.min(a.west, p.lon - pad), east: Math.max(a.east, p.lon + pad), north: Math.max(a.north, p.lat + pad), south: Math.min(a.south, p.lat - pad) }),
    b,
  );
}

const proj = (b: Bounds, ox = 0, oy = 0) => (lat: number, lon: number) => ({ x: ox + (lon - b.west) * S * COS, y: oy + (b.north - lat) * S });
const size = (b: Bounds) => ({ w: (b.east - b.west) * S * COS, h: (b.north - b.south) * S });
const path = (rings: Ring[], p: ReturnType<typeof proj>) =>
  rings.map((r) => r.map(([lat, lon], i) => { const { x, y } = p(lat, lon); return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join("") + "Z").join("");

// 參考用的城市名（旅客最常去的幾個；座標來自天氣頁的城市表）
const LABELS: { id: string; dx: number; dy: number; anchor: "start" | "end" }[] = [
  { id: "sapporo", dx: -7, dy: 4, anchor: "end" },
  { id: "sendai", dx: -7, dy: 4, anchor: "end" },
  { id: "tokyo", dx: 6, dy: 14, anchor: "start" },
  { id: "osaka", dx: -4, dy: 16, anchor: "end" },
  { id: "fk", dx: -6, dy: -6, anchor: "end" },
  { id: "naha", dx: 8, dy: 4, anchor: "start" },
];

/** 圓的半徑：面積大致跟規模走（M2 → 2.5、M4 → 5.9、M6 → 9.3）；點多時整體縮小，九州那種擠在一起的才分得開 */
const radius = (mag: number | null, k: number) => Math.max(2, (2.5 + Math.max(0, (mag ?? 3) - 2) * 1.7) * k);
const density = (n: number) => (n > 60 ? 0.7 : n > 25 ? 0.85 : 1);

function whenText(at: string) {
  const tw = twDateTime(at);
  const jp = jstText(at);
  return { tw, jp: jp.split(" ")[0] === tw.split(" ")[0] ? jp.split(" ")[1] : jp };
}

export default function QuakeMap({ quakes, latestId }: { quakes: Quake[]; latestId?: string }) {
  const shown = quakes.filter((q): q is Quake & { lat: number; lon: number } => q.lat !== null && q.lon !== null && within(ACCEPT, q.lat, q.lon));
  const south = shown.filter((q) => isRyukyu(q.lat, q.lon));
  const north = shown.filter((q) => !isRyukyu(q.lat, q.lon));

  // 主框＝本州到九州＋主框裡的震央；小框＝奄美到與那國＋那邊的震央，貼在主框左上（日本海那塊空的）
  let main = extend(MAIN, north);
  const ry = extend(RYUKYU, south);
  const { w: iw, h: ih } = size(ry);
  const insetHits = (b: Bounds) => north.some((q) => { const p = proj(b)(q.lat, q.lon); return p.x < GAP + iw + 12 && p.y < GAP + ih + 12; });
  // 少見：主框的震央剛好落在小框的位置（例如日本海西北的深發地震）→ 不用小框，整個西南群島畫在原位
  const inset = !insetHits(main);
  if (!inset) main = extend(extend(main, south), [{ lat: ry.north, lon: ry.west }, { lat: ry.south, lon: ry.east }], 0);
  const { w: W, h: H } = size(main);
  const pMain = proj(main);
  const pRy = inset ? proj(ry, GAP, GAP) : pMain;
  const at = (lat: number, lon: number) => (inset && isRyukyu(lat, lon) ? pRy : pMain)(lat, lon);

  const k = density(shown.length);
  const markers: MapQuake[] = shown
    .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((q) => {
      const { x, y } = at(q.lat, q.lon);
      const { tw, jp } = whenText(q.at);
      const int = intensityLabel(q.maxInt);
      const mag = q.mag !== null ? `M${q.mag.toFixed(1)}` : null;
      const place = q.place ?? `震央調查中（${q.prefs[0]?.name ?? "日本"}）`;
      return {
        id: q.id,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        r: Math.round(radius(q.mag, k) * 10) / 10,
        rank: intensityRank(q.maxInt),
        tier: tierOf(q.maxInt),
        latest: q.id === latestId,
        place,
        tw,
        jp,
        int,
        mag,
        depth: depthText(q.depthKm),
        pref: q.place && q.prefs[0] ? `${q.prefs[0].name} ${intensityLabel(q.prefs[0].maxInt)}` : null,
        label: `震度 ${int}，${place}，台灣 ${tw}${mag ? `，${mag}` : ""}${q.id === latestId ? "（最新）" : ""}`,
      };
    });
  const outside = quakes.length - shown.length;

  // 陸地：背景混一點 --muted（淺色約 #e4e4e2、深色約 #262522），輪廓線 --muted 對背景 5:1 以上——陸地的形狀靠這條線讀
  const land = { style: { fill: "color-mix(in oklab, var(--muted) 16%, var(--bg))" }, stroke: "var(--muted)", strokeWidth: 1, strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" } as const;
  const base = (
    <g aria-hidden>
      <path d={path(MAIN_LAND, pMain)} {...land} />
      {inset && <rect x={GAP / 2} y={GAP / 2} width={iw + GAP} height={ih + GAP} fill="none" stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" rx={2} />}
      <path d={path(RYUKYU_LAND, pRy)} {...land} />
      {inset && (
        <text x={GAP + 3} y={GAP + 11} fontSize={10} fill="var(--muted)" className="font-sans">
          奄美・沖繩・先島
        </text>
      )}
    </g>
  );
  const labels = (
    <g aria-hidden pointerEvents="none">
      {LABELS.map(({ id, dx, dy, anchor }) => {
        const c = JP_WEATHER_CITIES.find((x) => x.id === id);
        if (!c) return null;
        const p = at(c.lat, c.lon);
        return (
          <g key={id}>
            <circle cx={p.x} cy={p.y} r={1.8} fill="var(--text)" />
            <text x={p.x + dx} y={p.y + dy} textAnchor={anchor} fontSize={11} fill="var(--text)" stroke="var(--bg)" strokeWidth={3} paintOrder="stroke" className="font-sans">
              {c.zh}
            </text>
          </g>
        );
      })}
    </g>
  );

  return (
    <figure className="m-0">
      <QuakeMapClient width={Math.ceil(W)} height={Math.ceil(H)} markers={markers} base={base} labels={labels} />
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-(--muted) font-light">
        {(["light", "felt", "strong"] as const).map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden>
              <circle cx="5" cy="5" r="4.5" fill={TIER_FILL[t]} fillOpacity={0.85} />
            </svg>
            {t === "light" ? "震度 1–2" : t === "felt" ? "震度 3–4" : "震度 5 弱以上"}
          </span>
        ))}
        <span>圓越大，規模越大；外框＝最新一筆</span>
        <span>海岸線為簡化示意{inset ? "，奄美以南在左上小框" : ""}</span>
        {outside > 0 && <span>（另有 {outside} 筆震央在圖外或還沒發表）</span>}
      </figcaption>
    </figure>
  );
}

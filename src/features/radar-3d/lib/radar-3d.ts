// /radar/3d 立體雷達的資料處理（純函式，client／測試共用；不能 import server-only 的東西）。
//
// 資料只有 /api/radar/live（全站唯一帶座標的 API，規則在 scripts/lib/radar-live.js 開頭）：
//   - 公開版是 now − delayMs 以前的取樣（預設延遲 5 分鐘），畫面照實標「延遲約 N 分鐘」
//   - 每筆 [id, lat, lon, alt(ft), speed(kt), track(°), vrate(ft/min)]；id 是每天換的雜湊，不是 ICAO hex
//   - 座標伺服器已經四捨五入到小數 3 位；這裡再 round3() 一次（萬一哪天 API 放寬，畫面還是 3 位）
//
// ⚠️ 隱私（硬規定，使用者已同意公開的只有「高雄機場周圍」）：
//   - 場景以小港機場（KHH）跑道中心為原點；不畫接收器、不畫以接收器為中心的距離圈（地面只用方格，不用同心圓）
//   - 顯示範圍固定（VIEW_KM 方框），不算、不顯示涵蓋範圍或最遠距離

export type Row = [id: string, lat: number, lon: number, alt: number | null, speed: number | null, track: number | null, vrate: number | null];
export type Ap = { i?: string; c?: string; n: string; e?: string; k?: string; kn?: string; la?: number; lo?: number; el?: number };
export type Route = { fi?: string; cs?: string; o: Ap; d: Ap };
export type Info = { f: string; al: string | null; an: string | null; ty: string | null; tn: string | null; rg?: string; mf?: string; ft?: string; ow?: string; cc?: string; rt?: Route };
export type Frame = {
  now: number;
  delayMs: number;
  samples: { t: number; ok: boolean; p: Row[] }[];
  info: Record<string, Info>;
  online: boolean;
};

/** 200 但欄位不對（例如 {}）當成沒抓到 */
export function isFrame(x: unknown): x is Frame {
  if (typeof x !== "object" || x === null) return false;
  const f = x as { now?: unknown; delayMs?: unknown; samples?: unknown; info?: unknown; online?: unknown };
  return typeof f.now === "number" && typeof f.delayMs === "number" && Array.isArray(f.samples) && typeof f.info === "object" && f.info !== null && typeof f.online === "boolean";
}

// 原點：小港機場跑道 09/27 中點（OurAirports，公開航空資料；跟 radar-map/aviation.json 的 RCKH 同一份）
export const KHH = { lat: 22.5771, lon: 120.35, elevFt: 31 };
export const KHH_RWY = { a: { lat: 22.5776, lon: 120.335 }, b: { lat: 22.5766, lon: 120.365 }, lengthFt: 10335, widthFt: 200, ids: ["09", "27"] as const };
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32 * Math.cos((KHH.lat * Math.PI) / 180);
export const FT_TO_KM = 0.0003048;
/** 地圖範圍（km，原點往四邊各多遠）：固定的方框，跟直播畫面一樣「地圖固定在高雄周邊」，不是接收範圍 */
export const VIEW_KM = 90;
export const TRAIL_MS = 5 * 60_000;
/** 播放時間比資料時間再往前一點，讓兩筆取樣之間有東西可以內插 */
export const BUFFER_MS = 4_000;
const KT_TO_KM_S = 1.852 / 3600;

export const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** 經緯度 → 場景座標（km）：x 往東、z 往南（three.js 右手座標，y 朝上，相機預設從南邊看過去） */
export function toXZ(lat: number, lon: number): [x: number, z: number] {
  return [(round3(lon) - KHH.lon) * KM_PER_DEG_LON, -(round3(lat) - KHH.lat) * KM_PER_DEG_LAT];
}

/** 高度（ft）→ 場景高度（km × 誇張倍率）。地面、不明都是 0 */
export function altY(altFt: number | null, exaggerate: number): number {
  return altFt && altFt > 0 ? altFt * FT_TO_KM * exaggerate : 0;
}

export const inView = (x: number, z: number) => Math.abs(x) <= VIEW_KM && Math.abs(z) <= VIEW_KM;

export type Phase = "ground" | "takeoff" | "climb" | "approach" | "descent" | "cruise";
export const PHASE_LABEL: Record<Phase, string> = {
  ground: "地面 · Ground",
  takeoff: "起飛爬升 · Departure",
  climb: "爬升 · Climb",
  approach: "進場下滑 · Approach",
  descent: "下降 · Descent",
  cruise: "平飛 · Cruise",
};

/**
 * 飛行階段：高度、爬升率（ft/min）、離小港多遠（km）。
 * 小港附近（40 km 內）、1 萬呎以下爬升＝起飛、下降＝進場；其他地方只分爬升／下降／平飛。
 */
export function phaseOf(alt: number | null, vr: number | null, sp: number | null, distKm: number): Phase {
  if (alt === 0 || (alt === null && (sp ?? 0) < 60)) return "ground";
  const low = alt !== null && alt < 10_000 && distKm < 40;
  if (vr !== null && vr >= 300) return low ? "takeoff" : "climb";
  if (vr !== null && vr <= -300) return low ? "approach" : "descent";
  return "cruise";
}

export type Pt = { t: number; x: number; z: number; row: Row };
/** 一份 frame 整理成「每架飛機依時間排好的位置」：每 5 秒換一次資料時做一次，動畫每格只做內插 */
export function indexFrame(f: Frame): Map<string, Pt[]> {
  const m = new Map<string, Pt[]>();
  const samples = [...f.samples].sort((a, b) => a.t - b.t);
  for (const s of samples) {
    for (const r of s.p) {
      if (!Array.isArray(r) || typeof r[1] !== "number" || typeof r[2] !== "number") continue;
      const [x, z] = toXZ(r[1], r[2]);
      const list = m.get(r[0]);
      if (list) list.push({ t: s.t, x, z, row: r });
      else m.set(r[0], [{ t: s.t, x, z, row: r }]);
    }
  }
  return m;
}

export type Pose = { x: number; z: number; alt: number | null; heading: number; row: Row };
/**
 * 播放時間 P 時的位置：兩筆取樣之間線性內插（高度也內插，爬升下滑才是連續的）；
 * 後面沒有取樣就用地速＋航向外推，最多 75 秒（之後當作飛走了，回 null）。
 */
export function poseAt(pts: Pt[], P: number): Pose | null {
  let i = -1;
  for (let j = 0; j < pts.length; j++) if (pts[j].t <= P) i = j;
  if (i < 0) return null;
  const a = pts[i];
  const b = pts[i + 1];
  if (b && b.t - a.t < 90_000) {
    const u = Math.min(1, Math.max(0, (P - a.t) / (b.t - a.t)));
    const aa = a.row[3];
    const ba = b.row[3];
    const alt = aa !== null && ba !== null ? aa + (ba - aa) * u : aa;
    const heading = a.row[5] ?? (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI;
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, alt, heading, row: a.row };
  }
  const dt = (P - a.t) / 1000;
  if (dt > 75) return null;
  const km = (a.row[4] ?? 0) * KT_TO_KM_S * dt;
  const rad = ((a.row[5] ?? 0) * Math.PI) / 180;
  const vr = a.row[6] ?? 0;
  const alt = a.row[3] !== null ? Math.max(0, a.row[3] + (vr * dt) / 60) : null;
  return { x: a.x + Math.sin(rad) * km, z: a.z - Math.cos(rad) * km, alt, heading: a.row[5] ?? 0, row: a.row };
}

/** 尾跡：播放時間往前 TRAIL_MS 的取樣（舊 → 新），最後接上現在的位置 */
export function trailAt(pts: Pt[], P: number, pose: Pose): { x: number; z: number; alt: number | null; t: number }[] {
  const out: { x: number; z: number; alt: number | null; t: number }[] = [];
  for (const q of pts) if (q.t <= P && q.t >= P - TRAIL_MS) out.push({ x: q.x, z: q.z, alt: q.row[3], t: q.t });
  out.push({ x: pose.x, z: pose.z, alt: pose.alt, t: P });
  return out;
}

export type Shown = {
  id: string;
  x: number;
  z: number;
  alt: number | null;
  sp: number | null;
  vr: number | null;
  heading: number;
  phase: Phase;
  info: Info | undefined;
};
/** 播放時間 P 時、在顯示範圍內的飛機（列表、資訊卡用；高的排前面） */
export function shownAt(index: Map<string, Pt[]>, info: Record<string, Info>, P: number): Shown[] {
  const out: Shown[] = [];
  for (const [id, pts] of index) {
    const p = poseAt(pts, P);
    if (!p || !inView(p.x, p.z)) continue;
    const dist = Math.hypot(p.x, p.z);
    out.push({ id, x: p.x, z: p.z, alt: p.alt, sp: p.row[4], vr: p.row[6] ?? null, heading: p.heading, phase: phaseOf(p.alt, p.row[6] ?? null, p.row[4], dist), info: info[id] });
  }
  return out.sort((a, b) => (b.alt ?? -1) - (a.alt ?? -1));
}

/** 顯示用的班號：旅客看的班號（BR145）優先，沒有就用無線電呼號，都沒有寫「無班號」（私人機、軍機等） */
export function flightNo(s: Pick<Shown, "info">): string {
  return s.info?.rt?.fi || s.info?.f || "無班號";
}

export const fmtFt = (v: number | null) => (v === null ? "–" : v <= 0 ? "地面" : `${Math.round(v).toLocaleString("en-US")} ft`);
export const fmtM = (v: number | null) => (v === null || v <= 0 ? "" : `${Math.round(v * 0.3048).toLocaleString("en-US")} m`);
export const fmtKt = (v: number | null) => (v === null ? "–" : `${Math.round(v)} kt`);
export const fmtKmh = (v: number | null) => (v === null ? "" : `${Math.round(v * 1.852)} km/h`);
export const fmtVr = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${Math.round(v).toLocaleString("en-US")} ft/min`);

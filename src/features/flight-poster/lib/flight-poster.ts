import { greatCircleKm } from "@/features/airport-distance/lib/flight-calc";

// 飛行紀錄海報產生器的計算（TODO E8，2026-11-29）：貼上航線 → 算出要畫的點、弧線、範圍、統計。全部在瀏覽器跑，資料不上傳。
// 輸入格式很寬鬆：一行一條，機場用三碼代碼，中間用空白、逗號、-、→、> 隔開；一行寫三個以上代表連續飛（TPE-NRT-LAX＝兩段）。

export interface PosterAirport {
  iata: string;
  lat: number;
  lon: number;
}

interface PosterRoute {
  a: string;
  b: string;
  /** 同一條（不分方向）飛了幾次 */
  count: number;
  km: number;
}

interface ParsedRoutes {
  routes: PosterRoute[];
  /** 輸入裡有、但機場資料庫找不到的代碼（拼錯或沒有定期航班） */
  unknown: string[];
  airports: PosterAirport[];
  totalKm: number;
  /** 所有航段加起來（含重複飛的次數） */
  flights: number;
}

const CODE = /[A-Za-z]{3}/g;

/** 一行文字 → 三碼代碼陣列（大寫）。其他字元都當分隔 */
export function codesOfLine(line: string): string[] {
  return (line.match(CODE) ?? []).map((c) => c.toUpperCase());
}

export function parseRoutes(text: string, db: Map<string, PosterAirport>): ParsedRoutes {
  const counts = new Map<string, { a: string; b: string; count: number }>();
  const unknown = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const codes = codesOfLine(line);
    for (const c of codes) if (!db.has(c)) unknown.add(c);
    for (let i = 0; i + 1 < codes.length; i++) {
      const [a, b] = [codes[i], codes[i + 1]];
      if (a === b || !db.has(a) || !db.has(b)) continue;
      const key = [a, b].toSorted().join("-");
      const prev = counts.get(key);
      if (prev) prev.count++;
      else counts.set(key, { a, b, count: 1 });
    }
  }
  const routes: PosterRoute[] = [...counts.values()].map((r) => ({ ...r, km: greatCircleKm(db.get(r.a)!, db.get(r.b)!) }));
  const used = [...new Set(routes.flatMap((r) => [r.a, r.b]))].toSorted();
  return {
    routes,
    unknown: [...unknown].toSorted(),
    airports: used.map((c) => db.get(c)!),
    totalKm: routes.reduce((n, r) => n + r.km * r.count, 0),
    flights: routes.reduce((n, r) => n + r.count, 0),
  };
}

/**
 * 把所有機場的經度「轉到同一側」：找出經度上最大的空白（例如太平洋），空白之後的當最西邊，其餘 +360。
 * 這樣東京（140）跟洛杉磯（-118→242）在地圖上是相鄰的，弧線從東京往東畫過太平洋剛好接到洛杉磯，不會被切成兩半。
 */
export function unwrapAirports(airports: PosterAirport[]): PosterAirport[] {
  if (airports.length < 2) return airports;
  const lons = airports.map((a) => a.lon).toSorted((x, y) => x - y);
  let gap = -1;
  let westIdx = 0;
  for (let i = 0; i < lons.length; i++) {
    const next = i + 1 < lons.length ? lons[i + 1] : lons[0] + 360;
    if (next - lons[i] > gap) {
      gap = next - lons[i];
      westIdx = (i + 1) % lons.length;
    }
  }
  const west = lons[westIdx];
  return airports.map((a) => ({ ...a, lon: a.lon < west ? a.lon + 360 : a.lon }));
}

/** 大圓弧線上的點（經緯度）：n 段球面線性內插。經度跟著起點連續（不跳 ±180），畫在等距圓柱投影上不會斷線 */
export function arcPoints(a: PosterAirport, b: PosterAirport, n = 48): { lat: number; lon: number }[] {
  const rad = Math.PI / 180;
  const toVec = (p: { lat: number; lon: number }) => [Math.cos(p.lat * rad) * Math.cos(p.lon * rad), Math.cos(p.lat * rad) * Math.sin(p.lon * rad), Math.sin(p.lat * rad)];
  const [v1, v2] = [toVec(a), toVec(b)];
  const dot = Math.min(1, Math.max(-1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
  const omega = Math.acos(dot);
  const out: { lat: number; lon: number }[] = [];
  let prevLon = a.lon;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // 兩點幾乎重合時 sin(omega)≈0，直接用起點
    const [k1, k2] = omega < 1e-9 ? [1, 0] : [Math.sin((1 - t) * omega) / Math.sin(omega), Math.sin(t * omega) / Math.sin(omega)];
    const v = [k1 * v1[0] + k2 * v2[0], k1 * v1[1] + k2 * v2[1], k1 * v1[2] + k2 * v2[2]];
    const lat = Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad;
    let lon = Math.atan2(v[1], v[0]) / rad;
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    out.push({ lat, lon });
  }
  return out;
}

export interface Bounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** 把所有弧線包起來的範圍，四周留邊；太窄的方向補到最小寬高，避免只有一條短航線時地圖放太大 */
export function fitBounds(points: { lat: number; lon: number }[], pad = 0.12, minSpan = 12): Bounds {
  if (points.length === 0) return { west: -180, east: 180, south: -60, north: 80 };
  const lons = points.map((p) => p.lon);
  const lats = points.map((p) => p.lat);
  let [west, east, south, north] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const grow = (lo: number, hi: number): [number, number] => {
    const span = Math.max(hi - lo, minSpan);
    const mid = (lo + hi) / 2;
    return [mid - span / 2 - span * pad, mid + span / 2 + span * pad];
  };
  [west, east] = grow(west, east);
  [south, north] = grow(south, north);
  return { west, east, south: Math.max(-85, south), north: Math.min(85, north) };
}

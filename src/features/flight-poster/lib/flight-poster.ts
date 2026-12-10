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

export interface LabelDot {
  iata: string;
  x: number;
  y: number;
  /** 越大越優先標（這個機場被飛了幾段）：擠在一起時留下主要的機場 */
  weight: number;
}

export interface LabelSpot {
  iata: string;
  /** false＝四周都沒有空位，這個代碼不標（地圖上還是有點） */
  show: boolean;
  /** 文字起點（textAnchor＝start，y 是基線） */
  x: number;
  y: number;
  /** 離點比較遠時畫一條引線：從點的邊緣到文字框最近的一點 */
  leader: { x1: number; y1: number; x2: number; y2: number } | null;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const hit = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * 機場代碼避讓（2026-12-10，地圖頁無障礙包：原本只看「點跟點離 34 單位以上」，文字寬約 40，兩個點隔 35 就會讓文字壓到隔壁的點與字）。
 * 照 weight 由大到小，每個點在四周 8 個方向、由近到遠 3 圈找第一個不碰到「任何點、已放的文字」而且在範圍內的位置；
 * 第 2、3 圈離點較遠、畫引線連回去。三圈都沒位置就不標（show: false），留下主要機場。純函式，fontSize 由呼叫端依畫面大小給。
 */
export function placeLabels(dots: LabelDot[], opts: { fontSize: number; bounds: Box; dotR?: number }): LabelSpot[] {
  const { fontSize: fs, bounds } = opts;
  const r = opts.dotR ?? 4.5;
  const w = 3 * (fs * 0.7 + fs * 0.1);
  // 文字框＝瀏覽器量到的 <text> 外框（Helvetica／Arial：基線上方約 0.91 倍字級、下方約 0.22），不是只有大寫字形那一截
  const h = fs * 1.13;
  const descent = fs * 0.22;
  const pad = fs * 0.15;
  const dotBox = (d: LabelDot): Box => ({ x0: d.x - r - 2, y0: d.y - r - 2, x1: d.x + r + 2, y1: d.y + r + 2 });
  const placed: Box[] = [];
  const out = new Map<string, LabelSpot>();
  const gaps = [r + fs * 0.3, r + fs * 1.1, r + fs * 2.1];
  const order = dots.toSorted((a, b) => b.weight - a.weight || a.iata.localeCompare(b.iata));
  for (const d of order) {
    let spot: LabelSpot | null = null;
    search: for (const [tier, g] of gaps.entries()) {
      const k = g * 0.72;
      const cands: [number, number][] = [
        [d.x + g, d.y - h / 2], // 東
        [d.x + k, d.y - k - h], // 東北
        [d.x + k, d.y + k], // 東南
        [d.x - g - w, d.y - h / 2], // 西
        [d.x - k - w, d.y - k - h], // 西北
        [d.x - k - w, d.y + k], // 西南
        [d.x - w / 2, d.y - g - h], // 北
        [d.x - w / 2, d.y + g], // 南
      ];
      for (const [x0, y0] of cands) {
        const box: Box = { x0, y0, x1: x0 + w, y1: y0 + h };
        if (box.x0 < bounds.x0 || box.x1 > bounds.x1 || box.y0 < bounds.y0 || box.y1 > bounds.y1) continue;
        const grown: Box = { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad };
        if (placed.some((p) => hit(grown, p)) || dots.some((o) => hit(grown, dotBox(o)))) continue;
        placed.push(grown);
        let leader: LabelSpot["leader"] = null;
        if (tier > 0) {
          const nx = Math.min(Math.max(d.x, box.x0), box.x1);
          const ny = Math.min(Math.max(d.y, box.y0), box.y1);
          const len = Math.hypot(nx - d.x, ny - d.y) || 1;
          leader = { x1: d.x + ((nx - d.x) / len) * r, y1: d.y + ((ny - d.y) / len) * r, x2: nx, y2: ny };
        }
        spot = { iata: d.iata, show: true, x: box.x0, y: box.y1 - descent, leader };
        break search;
      }
    }
    out.set(d.iata, spot ?? { iata: d.iata, show: false, x: d.x, y: d.y, leader: null });
  }
  return dots.map((d) => out.get(d.iata)!);
}

// 地圖的鍵盤導覽（2026-12-03）：純函式，選舉地圖與水硬度地圖（features/election-map/components/ElectionMap.tsx）、日本都道府縣地圖（shared/japan-map/）共用。
// 2026-12-14 從 features/election-map/components/ 搬來 shared（日本地圖也要用）；單元測試仍在 features/election-map/components/map-nav.test.ts（用台灣縣市的真資料測）。
// SVG 座標的 y 往下變大，所以「北」＝ y 小。

export type NavDir = "up" | "down" | "left" | "right";
interface Pt {
  k: string;
  /** 標籤位置（多邊形的代表點） */
  a: [number, number];
}

/** 北→南、同一緯度帶西→東（帶寬＝整張圖高度的 2%，避免幾乎同高的兩塊因為一點點差距排反） */
export function mapOrder<T extends Pt>(units: readonly T[]): T[] {
  if (!units.length) return [];
  const ys = units.map((u) => u.a[1]);
  const band = Math.max(1e-9, (Math.max(...ys) - Math.min(...ys)) * 0.02);
  return units.toSorted((p, q) => Math.round(p.a[1] / band) - Math.round(q.a[1] / band) || p.a[0] - q.a[0]);
}

const VEC: Record<NavDir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * 從 from 往 dir 方向找下一個單位：只看落在那個方向 ±60° 扇形裡的，分數＝前進距離＋2×偏離距離（偏離越多越不像「那個方向」）。
 * 扇形裡沒有（例如已經在最東邊還按右）就退回北→南順序的下一個／上一個，保證每個單位都走得到。
 * units 要是已經排好的 mapOrder 結果（只放可以選的）。
 */
export function neighbor(units: readonly Pt[], from: string, dir: NavDir): string | null {
  const i = units.findIndex((u) => u.k === from);
  if (i < 0) return units[0]?.k ?? null;
  const [vx, vy] = VEC[dir];
  const [x0, y0] = units[i].a;
  let best: string | null = null;
  let bestScore = Infinity;
  for (const u of units) {
    if (u.k === from) continue;
    const dx = u.a[0] - x0;
    const dy = u.a[1] - y0;
    const along = dx * vx + dy * vy;
    const perp = Math.abs(dx * vy - dy * vx);
    if (along <= 0 || perp > along * Math.tan((60 * Math.PI) / 180)) continue;
    const score = along + 2 * perp;
    if (score < bestScore) {
      bestScore = score;
      best = u.k;
    }
  }
  if (best) return best;
  const step = dir === "down" || dir === "right" ? 1 : -1;
  return units[i + step]?.k ?? null;
}

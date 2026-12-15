// 地面要畫的東西（場景座標 km，原點＝小港機場）：海岸線、附近機場跑道、方格。
// 海岸線與機場跑道共用直播畫面的公開資料（features/radar/data/radar-map：Natural Earth 海岸線、OurAirports 跑道，皆公有領域）。
// ⚠️ 不畫接收器、不畫同心距離圈：地面只有方格，範圍固定是 VIEW_KM 的方框（不是接收範圍）。
import coast from "@/features/radar/data/radar-map/coast.json";
import aviation from "@/features/radar/data/radar-map/aviation.json";
import { FT_TO_KM, KHH_RWY, VIEW_KM, toXZ } from "./radar-3d";

type XZ = [number, number];
const EDGE = VIEW_KM * 1.02;
const inside = ([x, z]: XZ) => Math.abs(x) <= EDGE && Math.abs(z) <= EDGE;

/** 海岸線切成範圍內的折線（[lon, lat] 環 → 場景座標；出了方框就斷開） */
export function coastLines(): XZ[][] {
  const out: XZ[][] = [];
  for (const ring of coast as number[][][]) {
    let cur: XZ[] = [];
    for (const [lon, lat] of ring) {
      const p = toXZ(lat, lon);
      if (inside(p)) cur.push(p);
      else if (cur.length) {
        if (cur.length > 1) out.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out;
}

export type Runway = { id: string; iata: string | null; a: XZ; b: XZ; ends: [string, string] };
/** 範圍內其他機場的跑道（小港另外畫） */
export function otherRunways(): Runway[] {
  const out: Runway[] = [];
  for (const ap of (aviation as unknown as { airports: { id: string; iata: string | null; rwy: [number, number, number, number, string, string, number][] }[] }).airports) {
    if (ap.id === "RCKH") continue;
    for (const r of ap.rwy) {
      const a = toXZ(r[0], r[1]);
      const b = toXZ(r[2], r[3]);
      if (inside(a) && inside(b)) out.push({ id: ap.id, iata: ap.iata, a, b, ends: [r[4], r[5]] });
    }
  }
  return out;
}

/** 小港跑道 09/27 的兩端（09 在西、27 在東）、方向單位向量、長度（km） */
export function khhRunway() {
  const a = toXZ(KHH_RWY.a.lat, KHH_RWY.a.lon);
  const b = toXZ(KHH_RWY.b.lat, KHH_RWY.b.lon);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir: XZ = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { a, b, dir, len, lengthKm: KHH_RWY.lengthFt * FT_TO_KM, angle: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
}

/** 地面方格（每 step km 一條，含外框） */
export function gridSegments(step = 15): [XZ, XZ][] {
  const out: [XZ, XZ][] = [];
  for (let v = -VIEW_KM; v <= VIEW_KM + 1e-6; v += step) {
    out.push([[v, -VIEW_KM], [v, VIEW_KM]]);
    out.push([[-VIEW_KM, v], [VIEW_KM, v]]);
  }
  return out;
}

/** 3° 下滑道：從跑道頭往外 nm 海里，高度 = 距離 × tan 3°（ft），回傳場景座標的兩端點（y 已乘誇張倍率） */
export function glidePath(threshold: XZ, outward: XZ, nm: number, exaggerate: number): [number, number, number][] {
  const km = nm * 1.852;
  const h = km * Math.tan((3 * Math.PI) / 180) * exaggerate;
  return [
    [threshold[0], 0.02, threshold[1]],
    [threshold[0] + outward[0] * km, h, threshold[1] + outward[1] * km],
  ];
}

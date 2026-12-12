// 颱風 × 小港航班（/tools/typhoon-flights，2026-12-12）共用型別與小工具。
// 兩個颱風來源（日本氣象廳、台灣氣象署）各自轉成同一種 TyphoonInfo，畫面不用管來源差異。

export type Source = "jma" | "cwa";

export interface TyphoonInfo {
  source: Source;
  id: string;
  /** 中文名（氣象署有；氣象廳只有片假名／英文，這裡放英文） */
  name: string;
  nameEn: string | null;
  /** 編號：氣象廳「台風第 N 號」的 N、氣象署的颱風編號；熱帶低氣壓沒有 */
  number: string | null;
  kind: "typhoon" | "td";
  /** 最新一筆位置（實況）的時間，ISO 字串 */
  at: string | null;
  lat: number | null;
  lon: number | null;
  pressureHpa: number | null;
  /** 近中心最大風速（10 分鐘平均）m/s */
  windMs: number | null;
  gustMs: number | null;
  /** 白話移動方向與速度（來源給什麼寫什麼，不自己推） */
  movement: string | null;
  /** 強度／大小（氣象廳給的日文，原樣；氣象署由風速換算） */
  intensity: string | null;
  scale: string | null;
  /** 中心到小港機場的直線距離（公里），沒有位置就是 null */
  distanceKm: number | null;
}

/** 小港機場（KHH）座標：公開資料，量距離用 */
export const KHH_LAT = 22.5771;
export const KHH_LON = 120.3502;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

export const distanceToKhh = (lat: number | null, lon: number | null): number | null =>
  lat === null || lon === null ? null : Math.round(haversineKm(KHH_LAT, KHH_LON, lat, lon));

/** 數字或數字字串 → number，其他（空字串、"-"、undefined）→ null */
export function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export const asArray = <T>(v: T | T[] | null | undefined): T[] => (Array.isArray(v) ? v : v == null || (v as unknown) === "" ? [] : [v]);

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

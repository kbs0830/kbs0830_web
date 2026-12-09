import type { JpyRate } from "@/features/jpy/lib/jpy-rate";

/** /api/jpy-rate 回來的 JSON 形狀對不對（banks、trend 都要是陣列）；client 的 useJson 守門用，不 import 伺服器端的 jpy-rate 實作 */
export const isJpyRate = (x: unknown): x is JpyRate => {
  if (typeof x !== "object" || x === null) return false;
  const r = x as { banks?: unknown; trend?: unknown };
  return Array.isArray(r.banks) && Array.isArray(r.trend);
};

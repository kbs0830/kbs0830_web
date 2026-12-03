import "server-only";
import { tdxCached } from "@/lib/tdx/client";
import { LIVE_MAX_AGE_MS, parseLiveBoard, type LiveBoard } from "./live-model";

// 台鐵即時誤點的取得（2026-12-03）：TDX v3/Rail/TRA/TrainLiveBoard 一次回全線，來源每 60 秒更新。
// 快取 3 分鐘＝全站最多每 3 分鐘 1 次呼叫，不管多少訪客同時查（使用者 2026-12-03：「更新頻率不要太高，太高像是在攻擊API!大概3MIN吧?」；來源本身每 60 秒更新，TDX 額度每分鐘 5 次）。
// 掛掉給上一次的資料；超過 10 分鐘沒更新的視為沒有即時資料（回 null，呼叫端照表定）。
export const LIVE_TTL_MS = 180_000;

export async function getLiveBoard(): Promise<{ board: LiveBoard; stale: boolean } | null> {
  const hit = await tdxCached("tra-live", LIVE_TTL_MS, "/v3/Rail/TRA/TrainLiveBoard", parseLiveBoard);
  if (!hit) return null;
  if (Date.now() - hit.value.updatedAt > LIVE_MAX_AGE_MS) return null;
  return { board: hit.value, stale: hit.stale };
}

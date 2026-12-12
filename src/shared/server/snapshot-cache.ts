import "server-only";
import { cached, peekCached } from "@/shared/server/live-cache";
import { dataFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";

// 有磁碟快照的外部 API 快取（2026-12-13，Open-Meteo 每日額度 429 後）。比 live-cache 的 cached() 多三件事：
//   1. 最後一次成功的資料存在 data/<檔名>：部署重啟後、未過 TTL 就直接用，不重抓（原本每次部署每個 key 都重打一次外部 API）
//   2. 抓失敗（429、逾時）時給磁碟上的舊資料＋舊的時間（stale: true），完全沒有才回 null
//   3. OPEN_METEO_OFFLINE=1（scripts/test-server.js 設的）：完全不連網路，只讀快照、不管多舊——測試站空快取跑 E2E 也不會去打真的 API
// 回傳值跟 cached() 一樣：{ value, at, stale } | null。

export interface Snap<T> {
  value: T;
  /** 這份資料什麼時候抓的（ms） */
  at: number;
  stale: boolean;
}

export const openMeteoOffline = () => process.env.OPEN_METEO_OFFLINE === "1";

export async function cachedWithSnapshot<T>(
  key: string,
  file: { env: string; name: string },
  ttlMs: number,
  loader: () => Promise<T>,
  {
    failRetryMs = 5 * 60_000,
    valid = () => true,
    maxWaitMs,
    offlineAware = true,
  }: { failRetryMs?: number; valid?: (v: T) => boolean; maxWaitMs?: number; offlineAware?: boolean } = {},
): Promise<Snap<T> | null> {
  const path = dataFile(file.env, file.name);
  const raw = readJsonFile<{ at?: number; value?: T }>(path);
  const snap = raw && typeof raw.at === "number" && raw.value != null && valid(raw.value) ? { at: raw.at, value: raw.value } : null;
  // maxWaitMs：重抓最多等這麼久，慢的先給磁碟上的舊資料（背景照樣抓完、寫快照）；offlineAware: false＝不是 Open-Meteo 的資料（日幣牌價），測試站照常連線
  if (offlineAware && openMeteoOffline()) return snap && { ...snap, stale: false };
  if (snap && Date.now() - snap.at < ttlMs) return { ...snap, stale: false };
  const live = await cached(
    key,
    ttlMs,
    async () => {
      const v = await loader();
      writeJsonFile(path, { at: Date.now(), value: v }, { atomic: true });
      return v;
    },
    { failRetryMs, maxWaitMs },
  );
  if (live && (!snap || live.at >= snap.at)) return live;
  return snap && { ...snap, stale: true };
}

/**
 * 只讀不抓（2026-12-13，MCP 工具用）：記憶體快取跟磁碟快照取比較新的那份，**絕不連外部 API、不觸發重抓**，也不管過期。
 * 完全沒有資料回 null。跟 cachedWithSnapshot 用同一個 key 與檔名，兩邊看到的是同一份資料。
 */
export function peekSnapshot<T>(key: string, file: { env: string; name: string }): Snap<T> | null {
  const mem = peekCached<T>(key);
  const raw = readJsonFile<{ at?: number; value?: T }>(dataFile(file.env, file.name));
  const disk = raw && typeof raw.at === "number" && raw.value != null ? { at: raw.at, value: raw.value, stale: false } : null;
  if (mem && (!disk || mem.at >= disk.at)) return mem;
  return disk;
}

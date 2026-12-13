import "server-only"; // 只能在伺服器跑（抓外部 API、記憶體快取）：被 client 元件 import 到時 build 直接報錯
import { setTimeout as wait } from "node:timers/promises";
import { recordFetch } from "@/shared/server/live-cache-usage";
import { recordFallback, withOutboundContext } from "@/shared/server/outbound-log";
// 外部 API 的伺服器端快取（TODO D 系列，2026-11-22）：天氣、匯率、空氣品質、機場航班共用。
// 做法照 Cloudflare 流量那套：伺服器去抓、存在記憶體，訪客的瀏覽器不連第三方（不用改 CSP、不把訪客 IP 給別人）。
//   - 過期才重抓；同一時間只抓一次（很多人同時打開頁面也只有一個請求出去）
//   - 抓失敗就繼續給上一次成功的資料（跟日圓匯率作品的 LKG 回退同一個想法），完全沒有過就回 null，畫面不顯示那塊
//   - 失敗後 failRetryMs 內不重試，不要對壞掉的服務一直打
// 存在 module 層級：scripts/server.js 是長駐的 process，部署重啟才清空（重啟後第一個請求重抓）。

interface Entry<T> {
  value: T | null;
  at: number; // 上次成功的時間
  failedAt: number;
  pending: Promise<T | null> | null;
}

// 掛在 globalThis 上（2026-12-06）：Next 的頁面與 API route 是分開打包的，各自 import 這個模組會各有一份 Map，
// 同一個 key 在頁面與 API 各抓一次（實測：YouBike 3 分鐘 TTL 內，頁面抓完、按「離我最近」又多打一次 TDX，吃共用額度）。共用同一張表就只抓一次
const entries = ((globalThis as { __kbsLiveCache?: Map<string, Entry<unknown>> }).__kbsLiveCache ??= new Map<string, Entry<unknown>>());

const MAX_ENTRIES = 500;

interface Cached<T> {
  value: T;
  /** 這份資料是什麼時候抓的（ms） */
  at: number;
  /** 最近一次重抓失敗、現在給的是舊資料 */
  stale: boolean;
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  { failRetryMs = 60_000, now = Date.now(), maxWaitMs, loadedAt }: { failRetryMs?: number; now?: number; maxWaitMs?: number; loadedAt?: () => number | undefined } = {},
): Promise<Cached<T> | null> {
  let e = entries.get(key) as Entry<T> | undefined;
  if (!e) {
    e = { value: null, at: 0, failedAt: 0, pending: null };
    // 筆數上限（健檢 §5.4-H）：key 若含使用者輸入會無限長；Map 照插入順序，超過就淘汰最舊的（不動正在抓的）
    if (entries.size >= MAX_ENTRIES) {
      for (const [k, v] of entries) {
        if (!v.pending) entries.delete(k);
        if (entries.size < MAX_ENTRIES) break;
      }
    }
    entries.set(key, e);
  }
  const fresh = e.value !== null && now - e.at < ttlMs;
  const coolingDown = now - e.failedAt < failRetryMs;
  if (!fresh && !coolingDown) {
    const entry = e;
    // withOutboundContext：loader 裡發出的 fetch 在 logs/outbound/ 會帶 key（＝快取過期去重抓），抓失敗另記一行 fallback（2026-12-13）
    entry.pending ??= withOutboundContext({ key }, loader)
      .then((v) => {
        entry.value = v;
        entry.at = loadedAt?.() ?? Date.now(); // loadedAt：資料其實是更早抓的（從磁碟讀回來的），資料時間照實
        entry.failedAt = 0;
        recordFetch(key, true);
        return v;
      })
      .catch((err) => {
        entry.failedAt = Date.now();
        recordFetch(key, false);
        recordFallback(key, entry.value !== null, err);
        console.warn(`[live-cache] ${key} 抓不到：${err instanceof Error ? err.message : err}`);
        return null;
      })
      .finally(() => {
        entry.pending = null;
      });
    // maxWaitMs：重抓最多等這麼久，超過就先給上一次成功的（沒有才是 null）；重抓照樣在背景跑完、存起來。不給就等到抓完（原本行為）
    if (maxWaitMs === undefined) await entry.pending;
    else await Promise.race([entry.pending, wait(maxWaitMs, undefined, { ref: false })]);
  }
  if (e.value === null) return null;
  return { value: e.value, at: e.at, stale: e.failedAt > e.at };
}

/** 只看現有快取（含過期的），不打網路、不觸發重抓；完全沒有過回 null（給不該消耗外部額度的請求用，例：爬蟲） */
export function peekCached<T>(key: string): Cached<T> | null {
  const e = entries.get(key) as Entry<T> | undefined;
  if (!e || e.value === null) return null;
  return { value: e.value, at: e.at, stale: e.failedAt > e.at };
}

/** 抓 JSON／文字的共用設定：逾時 10 秒、帶一般瀏覽器 UA（台銀的 CSV 沒帶 UA 會被擋成驗證頁） */
const FETCH_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export async function fetchText(url: string, timeoutMs = 10_000): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": FETCH_UA }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

export async function fetchJson<T = unknown>(url: string, timeoutMs = 10_000): Promise<T> {
  return JSON.parse(await fetchText(url, timeoutMs)) as T;
}

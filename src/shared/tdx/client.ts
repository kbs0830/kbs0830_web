import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { dataFile, logFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";
import { headers } from "next/headers";
import { cached, peekCached } from "@/shared/server/live-cache";
import { withOutboundContext } from "@/shared/server/outbound-log";
import { isBrowserUA } from "@scripts/lib/bot-patterns.js";
import { createRecorder, FLUSH_MS, SAVING_TTL_MS, savingActive, TOKEN_PATH } from "@scripts/lib/tdx-usage.js";

// 交通部 TDX（運輸資料流通服務平臺）共用用戶端（2026-12-03；台鐵即時誤點、高鐵座位、之後的 TDX 功能都走這支）。
// 只在伺服器跑：金鑰在 .env.local 的 TDX_CLIENT_ID／TDX_CLIENT_SECRET，不傳給瀏覽器、不印出來、不寫 log、不進錯誤訊息。
//   - token：OAuth2 client credentials，有效 24 小時；記憶體快取、到期前 5 分鐘換新，同時只換一次；401 清掉重換
//   - 額度：2026-12-03 實測這把學生研究版金鑰是「每分鐘 5 次」（回應標頭 x-ratelimit-limit-minute=5，超過回 429＋retry-after）。
//     整把金鑰全站共用，所以這裡有兩道：
//       1. 滑動視窗：1 分鐘最多送 TDX_MAX_PER_MINUTE（4）次，留 1 次給人工測試；超過直接丟 TdxError(code "budget")、不打網路
//       2. 收到 429 記下 blockedUntil，期間的請求直接丟 TdxError(429)、不打網路
//     兩種都讓 tdxCached 立刻給上一次的資料，不讓訪客乾等。新功能要先算每分鐘會用掉幾次，快取時間照這個訂。
//   - 請求排隊、彼此至少間隔 MIN_GAP_MS；5xx／網路錯誤退讓重試（預設最多 3 次，每次重試也算額度）
//   - 用量紀錄（2026-12-13）：每次真的送出的請求（含重試、token 換發）記一筆次數／位元組／狀態碼，每 5 分鐘＋程序結束寫 logs/tdx-usage.json；
//     只記路徑，不記查詢字串、金鑰、token、Authorization。看用 `node scripts/tdx-usage.js`
//   - 省點數模式（2026-12-13，原因／數字／使用者原話在 scripts/lib/tdx-usage.js 開頭那一區）：到 12/31 為止 tdxCached 的 TTL 至少 7 天，
//     結果存 data/tdx-cache/<key>.json（重啟後讀回來、資料時間照實）；本月（網站＋腳本合計）達 MONTH_CAPS 上限就不再打網路。
//     各功能自己的 TTL 常數（tra 3 分、freeway 5 分、khh 3～10 分、thsr 3 分）沒動，1/1 自動恢復。
//     用量估算：6 個即時 key ＋ thsr 座位（每個起站一個 key，實際只有被查過的）每 7 天各 1 次 ≈ 7～10 次／週，約 30～45 次／月（含 token 換發）；
//     頁面沒人看就一次都不打。實際用量看 `node scripts/tdx-usage.js`。
//   - tdxCached：包 live-cache 的 cached()，外部掛掉給上一次成功的資料（完全沒有過回 null，畫面不顯示那塊）
// 取得方式與授權：政府資料開放授權條款第 1 版，頁面上要標示「資料來源：交通部 TDX」（見 shared/tdx/attribution.ts）。

const BASE = "https://tdx.transportdata.tw";
const MIN_GAP_MS = 300;
const TOKEN_MARGIN_MS = 5 * 60_000;
const WINDOW_MS = 60_000;
export const TDX_MAX_PER_MINUTE = 4;

export type TdxErrorCode = "no-credentials" | "budget" | "rate-limited" | "http" | "network";

export class TdxError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** 429 時，TDX 說幾秒後才能再打 */
    readonly retryAfterSec?: number,
    readonly code: TdxErrorCode = status === 429 ? "rate-limited" : status !== undefined ? "http" : "network",
  ) {
    super(message);
    this.name = "TdxError";
  }
}

/** 有沒有設金鑰（沒設時頁面該優雅降級，不是噴錯） */
export const tdxConfigured = () => Boolean(process.env.TDX_CLIENT_ID && process.env.TDX_CLIENT_SECRET);

let token: { value: string; expiresAt: number } | null = null;
let tokenPending: Promise<string> | null = null;
let lastCall = 0;
/** 收到 429 後，這個時間（ms）以前不打網路 */
let blockedUntil = 0;
let queue: Promise<unknown> = Promise.resolve();
const sent: number[] = []; // 近 1 分鐘送出 API 呼叫的時間
const usage = createRecorder({ source: "site", file: () => logFile("tdx-usage.json"), flushMs: FLUSH_MS });
/** 立刻把累積的用量寫檔（測試用；平常 5 分鐘一次＋程序結束） */
export const _flushTdxUsage = () => usage.flush();
/** 本月用量（網站＋腳本合計；後台、測試用） */
export const tdxMonthUsed = () => usage.monthUsed();

async function fetchToken(): Promise<string> {
  const id = process.env.TDX_CLIENT_ID;
  const secret = process.env.TDX_CLIENT_SECRET;
  if (!id || !secret) throw new TdxError("TDX 金鑰沒設定", undefined, undefined, "no-credentials");
  let res: Response;
  try {
    res = await fetch(`${BASE}/auth/realms/TDXConnect/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    usage.record({ path: TOKEN_PATH, status: 0 });
    throw new TdxError("TDX token 連不上");
  }
  if (!res.ok) {
    usage.record({ path: TOKEN_PATH, status: res.status, headers: res.headers });
    throw new TdxError(`TDX token HTTP ${res.status}`, res.status);
  }
  const text = await res.text();
  usage.record({ path: TOKEN_PATH, status: res.status, bytes: Buffer.byteLength(text) });
  const j = JSON.parse(text) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new TdxError("TDX token 回應沒有 access_token", res.status);
  token = { value: j.access_token, expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000 - TOKEN_MARGIN_MS };
  return token.value;
}

async function getToken(): Promise<string> {
  if (token && Date.now() < token.expiresAt) return token.value;
  tokenPending ??= fetchToken().finally(() => {
    tokenPending = null;
  });
  return tokenPending;
}

/** 試著佔一個呼叫名額；滿了回 false */
function takeSlot(now = Date.now()): boolean {
  while (sent.length > 0 && now - sent[0] >= WINDOW_MS) sent.shift();
  if (sent.length >= TDX_MAX_PER_MINUTE) return false;
  sent.push(now);
  return true;
}

/** 近 1 分鐘已用的呼叫數（測試與後台用） */
export const tdxCallsLastMinute = () => {
  const now = Date.now();
  return sent.filter((t) => now - t < WINDOW_MS).length;
};

/** 讓請求排隊、彼此至少間隔 MIN_GAP_MS（模組層級：整個 server process 共用一條） */
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

export interface TdxGetOptions {
  /** 單次請求逾時（預設 10 秒） */
  timeoutMs?: number;
  /** 最多試幾次（預設 3） */
  tries?: number;
}

const isFinal = (e: unknown) =>
  e instanceof TdxError && (e.code === "no-credentials" || e.code === "budget" || e.code === "rate-limited" || (e.status !== undefined && e.status !== 401 && e.status < 500));

/**
 * GET https://tdx.transportdata.tw/api/basic{path}，回傳解析後的 JSON。失敗丟 TdxError（不要吞掉回 null：「use cache」會把 null 存起來）。
 * path 例：`/v2/Rail/THSR/AvailableSeatStatusList/1000`；`$format=JSON` 會自動補上。
 */
export async function tdxGet<T = unknown>(path: string, { timeoutMs = 10_000, tries = 3 }: TdxGetOptions = {}): Promise<T> {
  // TDX_OFFLINE=1（測試站／E2E 用）：完全不連網、不計用量；tdxCached 會給磁碟（暫存 data）上的快照，沒有就照降級顯示
  if (process.env.TDX_OFFLINE === "1") throw new TdxError("TDX_OFFLINE：測試模式不連 TDX", undefined, undefined, "budget");
  const url = `${BASE}/api/basic${path}${path.includes("?") ? "&" : "?"}%24format=JSON`;
  const name = path.split("?")[0];
  let lastErr: unknown;
  for (let i = 1; i <= tries; i++) {
    try {
      const left = blockedUntil - Date.now();
      if (left > 0) throw new TdxError("TDX 每分鐘額度用完，稍後再試", 429, Math.ceil(left / 1000));
      // 當月硬上限（網站＋腳本合計，數字在 scripts/lib/tdx-usage.js 的 MONTH_CAPS）：達到就不打網路，tdxCached 給上一次的資料
      if (usage.capReached()) throw new TdxError("TDX 本月用量已達本站上限（省點數）", undefined, undefined, "budget");
      const tk = await getToken();
      if (!takeSlot()) throw new TdxError("TDX 每分鐘呼叫數已達本站上限", undefined, undefined, "budget");
      const res = await throttled(async () =>
        // try：logs/outbound/ 那一行記這是第幾次嘗試（重試也是真的封包，額度照算）
        withOutboundContext({ try: i }, () =>
          fetch(url, { headers: { authorization: `Bearer ${tk}` }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" }),
        ).catch(() => {
          usage.record({ path: name, status: 0 });
          throw new TdxError(`TDX 連不上 ${name}`);
        }),
      );
      if (res.ok) {
        const buf = await res.arrayBuffer();
        usage.record({ path: name, status: res.status, bytes: buf.byteLength });
        return JSON.parse(new TextDecoder().decode(buf)) as T;
      }
      usage.record({ path: name, status: res.status, headers: res.headers });
      if (res.status === 429) {
        const sec = Number(res.headers.get("retry-after")) || 30;
        blockedUntil = Date.now() + Math.min(sec, 120) * 1000;
        throw new TdxError(`TDX ${name} HTTP 429（${sec} 秒後可再試）`, 429, sec);
      }
      if (res.status === 401) token = null; // token 被撤銷：下一輪重換
      throw new TdxError(`TDX ${name} HTTP ${res.status}`, res.status);
    } catch (e) {
      if (isFinal(e)) throw e;
      lastErr = e;
      if (i < tries) await sleep(600 * i);
    }
  }
  throw lastErr instanceof Error ? lastErr : new TdxError("TDX 請求失敗");
}

/**
 * 這個請求是不是「不是真人瀏覽器」（爬蟲、curl、edge-warm／load-check 等 kbs0830- 自家腳本；UA 判斷同 isBrowserUA）。
 * 2026-12-13：TDX 基礎方案點數快用完，非真人只讀現有快取、不打 TDX。不在請求範圍（背景記錄器、測試）→ 當真人（照常抓）。
 * 呼叫端要先 await connection()（本來就有），這裡才讀得到標頭。
 */
async function isBotRequest(): Promise<boolean> {
  // TDX_OFFLINE=1（測試站）本來就不連網：不分真人與否，一律走磁碟快照
  if (process.env.TDX_OFFLINE === "1") return false;
  try {
    return !isBrowserUA((await headers()).get("user-agent"));
  } catch (e) {
    if (e instanceof Error && /outside a request scope/i.test(e.message)) return false;
    throw e;
  }
}

/** 現在是省點數模式嗎（頁面標示用；到期日在 scripts/lib/tdx-usage.js 的 SAVING_UNTIL） */
export const tdxSaving = () => savingActive();

// 磁碟快取（省點數模式的前提：部署／重啟會清空記憶體，3 天以上的 TTL 才有意義）：每個 key 存最後一次成功的「原始回應」
// data/tdx-cache/<key>.json = { at, raw }；存原始回應而不是解析結果，因為解析結果有 Map（JSON 存不了），讀回來再 parse 一次。
interface DiskEntry<T> {
  at: number;
  raw: T;
}
const diskFile = (key: string) => dataFile(null, `tdx-cache/${key.replace(/[^\w.-]/g, "_")}.json`);
const readDisk = <T>(key: string) => {
  const d = readJsonFile<DiskEntry<T>>(diskFile(key));
  return d && typeof d.at === "number" && d.raw != null ? d : null;
};
/** 磁碟快取最近一次網路失敗的時間：失敗後 30 秒內不再試，直接用磁碟的舊資料 */
const diskFailedAt = new Map<string, number>();

/** parse 的第二個參數 fromDisk：true＝這份是從磁碟讀回來的舊資料（不是剛抓的），有副作用的 parse（例：寫歷史）要略過 */
export type TdxParse<T, R> = (raw: T, ctx: { fromDisk: boolean }) => R;

/**
 * tdxGet＋記憶體快取＋磁碟快取（過期才重抓、同時只抓一次、失敗給上一次的資料）；完全沒有資料回 null。parse 在成功抓到時跑一次。
 * 省點數模式（2026-12-13，見 scripts/lib/tdx-usage.js）：有效 TTL＝max(呼叫端給的, 7 天)；到期日後自動恢復呼叫端的 TTL。
 * 非真人請求（爬蟲、自家腳本）只讀現有記憶體快取，不打 TDX、不讀寫磁碟。
 */
export async function tdxCached<T, R = T>(key: string, ttlMs: number, path: string, parse?: TdxParse<T, R>, opts?: TdxGetOptions) {
  // 非真人只給現有快取（含過期的）；完全沒有就 null（頁面照原本的降級顯示）
  if (await isBotRequest()) return peekCached<R>(`tdx:${key}`);
  const ttl = savingActive() ? Math.max(ttlMs, SAVING_TTL_MS) : ttlMs;
  let diskAt: number | undefined;
  return cached<R>(
    `tdx:${key}`,
    ttl,
    async () => {
      diskAt = undefined;
      const make = (raw: T, fromDisk: boolean) => (parse ? parse(raw, { fromDisk }) : (raw as unknown as R));
      const disk = readDisk<T>(key);
      const useDisk = () => {
        diskAt = disk!.at;
        return make(disk!.raw, true);
      };
      if (disk && Date.now() - disk.at < ttl) return useDisk(); // 重啟後記憶體空了，但磁碟還新鮮：不打網路
      if (disk && Date.now() - (diskFailedAt.get(key) ?? 0) < 30_000) return useDisk();
      try {
        const raw = await tdxGet<T>(path, opts);
        const out = make(raw, false); // parse 丟例外（資料壞掉）就不存
        writeJsonFile(diskFile(key), { at: Date.now(), raw } satisfies DiskEntry<T>, { atomic: true });
        return out;
      } catch (e) {
        if (!disk) throw e;
        diskFailedAt.set(key, Date.now()); // 失敗（含本月上限）：給磁碟上最後一次的資料，資料時間照實
        return useDisk();
      }
    },
    { failRetryMs: 30_000, loadedAt: () => diskAt },
  );
}

/** 測試用：清掉 token、排隊與額度狀態 */
export function _resetTdxForTest() {
  token = null;
  tokenPending = null;
  lastCall = 0;
  blockedUntil = 0;
  queue = Promise.resolve();
  sent.length = 0;
  usage.discard();
  diskFailedAt.clear();
}

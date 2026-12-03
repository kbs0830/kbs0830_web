import "server-only";
import { cached } from "@/lib/live/live-cache";

// 交通部 TDX 運輸資料流通服務的共用用戶端（2026-12-03，台鐵即時誤點首先使用；高鐵、客運等之後也走這支）。
//   - OAuth2 client credentials：TDX_CLIENT_ID／TDX_CLIENT_SECRET 在 .env.local（scripts/server.js 啟動時載入成 process.env）。
//     token 約 24 小時有效，記在記憶體、過期前 10 分鐘換新；金鑰與 token 不印、不寫 log、不進錯誤訊息。
//   - 呼叫次數：實測 TDX 回應標頭 x-ratelimit-limit-minute＝5（每分鐘 5 次，超過回 429），所以這裡有全站共用的滑動視窗，
//     1 分鐘最多送 4 次（留 1 次給人工測試），超過直接丟 TdxError("budget")，呼叫端應該用 tdxCached 吃快取、不要每個訪客各打一次。
//   - 429 照 retry-after 冷卻；5xx／網路錯誤重試 1 次；401 清掉 token 換一次。逾時 10 秒。
//   - tdxCached：包 live-cache 的 cached()，外部掛掉給上一次的資料（stale）。
// 資料標示：「資料來源：交通部 TDX 運輸資料流通服務」。

const TOKEN_URL = "https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token";
const API = "https://tdx.transportdata.tw/api/basic";
const WINDOW_MS = 60_000;
export const TDX_MAX_PER_MINUTE = 4;

export class TdxError extends Error {
  constructor(public code: "no-credentials" | "budget" | "rate-limited" | "http" | "network", message: string) {
    super(message);
  }
}

let token: { value: string; exp: number } | null = null;
let tokenPending: Promise<string> | null = null;
const sent: number[] = []; // 近 1 分鐘送出 API 呼叫的時間
let coolUntil = 0;

async function fetchToken(): Promise<string> {
  const id = process.env.TDX_CLIENT_ID;
  const secret = process.env.TDX_CLIENT_SECRET;
  if (!id || !secret) throw new TdxError("no-credentials", "TDX 金鑰沒設定");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  }).catch(() => {
    throw new TdxError("network", "TDX token 連不上");
  });
  if (!res.ok) throw new TdxError("http", `TDX token ${res.status}`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new TdxError("http", "TDX token 回應沒有 access_token");
  token = { value: j.access_token, exp: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 600) * 1000 };
  return token.value;
}

async function getToken(): Promise<string> {
  if (token && Date.now() < token.exp) return token.value;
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

/** GET TDX 的 basic API。path 以 / 開頭、不含 host（例：/v3/Rail/TRA/TrainLiveBoard）；自動加 $format=JSON */
export async function tdxGet<T = unknown>(path: string, { timeoutMs = 10_000 }: { timeoutMs?: number } = {}): Promise<T> {
  const url = `${API}${path}${path.includes("?") ? "&" : "?"}$format=JSON`;
  let lastErr: TdxError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (Date.now() < coolUntil) throw new TdxError("rate-limited", "TDX 冷卻中（剛收到 429）");
    if (!takeSlot()) throw new TdxError("budget", "TDX 每分鐘呼叫數已達本站上限");
    const tk = await getToken();
    let res: Response;
    try {
      res = await fetch(url, { headers: { authorization: `Bearer ${tk}`, "accept-encoding": "gzip" }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    } catch {
      lastErr = new TdxError("network", `TDX 連不上 ${path}`);
      continue;
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after")) || 30;
      coolUntil = Date.now() + Math.min(wait, 120) * 1000;
      throw new TdxError("rate-limited", `TDX 429（${wait} 秒後再試）`);
    }
    if (res.status === 401) {
      token = null;
      lastErr = new TdxError("http", "TDX 401");
      continue;
    }
    if (res.status >= 500) {
      lastErr = new TdxError("http", `TDX ${res.status} ${path}`);
      continue;
    }
    if (!res.ok) throw new TdxError("http", `TDX ${res.status} ${path}`);
    return (await res.json()) as T;
  }
  throw lastErr ?? new TdxError("network", `TDX ${path}`);
}

/** tdxGet＋記憶體快取（過期才重抓、同時只抓一次、失敗給上次的資料）。ttlMs 請依資料更新頻率與每分鐘 5 次的額度估 */
export function tdxCached<T, R = T>(key: string, ttlMs: number, path: string, parse?: (raw: T) => R) {
  return cached<R>(`tdx:${key}`, ttlMs, async () => {
    const raw = await tdxGet<T>(path);
    return parse ? parse(raw) : (raw as unknown as R);
  }, { failRetryMs: 30_000 });
}

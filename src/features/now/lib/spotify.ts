import "server-only";

// Spotify 共用（2026-12-01）：access token 快取＋被限流（429）時整個暫停。「正在聽」（/api/spotify/now-playing）跟「近 4 週最常聽」（spotify-top.ts）都走這裡。
// 為什麼有這支：原本每個訪客每分鐘輪詢一次，後端每次都重新換 token、再打 1～2 次 Spotify，完全沒快取；
// server.log 一小時 60～155 次請求，E2E 一跑首頁又是一陣，2026-12-01 被 Spotify 擋了——429、Retry-After 16518 秒（約 4.6 小時），兩塊都不見。
// 現在：token 用到過期前 1 分鐘才換（Spotify 給 1 小時）；收到 429 就照 Retry-After 停下來，這段時間一個請求都不送（呼叫端拿舊資料或不顯示）。
// 存在 module 層級，跟 live-cache 一樣：部署重啟才清空（重啟後頂多再碰一次 429 又停下來）。

let token: { value: string; expiresAt: number } | null = null;
let tokenPending: Promise<string> | null = null;
let blockedUntil = 0;

/** 被限流、還在暫停中：呼叫端當作「這次抓不到」 */
export class SpotifyBlockedError extends Error {}

export function spotifyConfigured(): boolean {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  return Boolean(id && secret && refresh);
}

/** 暫停到什麼時候（ms，0＝沒有暫停） */
export function spotifyBlockedUntil(): number {
  return blockedUntil > Date.now() ? blockedUntil : 0;
}

function assertNotBlocked() {
  if (blockedUntil > Date.now()) {
    throw new SpotifyBlockedError(`Spotify 限流暫停中，到 ${new Date(blockedUntil).toISOString()}`);
  }
}

/** 429：照 Retry-After（秒）暫停；沒給就停 60 秒 */
function block(res: Response, what: string) {
  const sec = Number(res.headers.get("retry-after"));
  const ms = (Number.isFinite(sec) && sec > 0 ? sec : 60) * 1000;
  blockedUntil = Math.max(blockedUntil, Date.now() + ms);
  console.warn(`[spotify] ${what} 被限流（429），暫停到 ${new Date(blockedUntil).toISOString()}`);
  throw new SpotifyBlockedError(`Spotify ${what} 429`);
}

async function fetchToken(): Promise<string> {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) throw new Error("沒有設定 Spotify");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 429) block(res, "token");
  if (!res.ok) throw new Error(`Spotify token ${res.status}`);
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("Spotify 沒給 access_token");
  const ttl = (data.expires_in && data.expires_in > 0 ? data.expires_in : 3600) * 1000;
  token = { value: data.access_token, expiresAt: Date.now() + ttl - 60_000 };
  return data.access_token;
}

/** access token：快取到過期前 1 分鐘；同時好幾個請求只換一次 */
export async function spotifyToken(): Promise<string> {
  assertNotBlocked();
  if (token && token.expiresAt > Date.now()) return token.value;
  tokenPending ??= fetchToken().finally(() => {
    tokenPending = null;
  });
  return tokenPending;
}

/**
 * 打 Spotify Web API（path 例：`me/player/currently-playing`）。回傳 Response 給呼叫端判斷 200／204；
 * 429 → 暫停並丟 SpotifyBlockedError；401 → token 失效，清掉讓下次重換，並丟錯；其他非 2xx 丟錯。
 */
export async function spotifyGet(path: string): Promise<Response> {
  const access = await spotifyToken();
  const res = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${access}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 429) block(res, path.split("?")[0]);
  if (res.status === 401) token = null;
  if (!res.ok) throw new Error(`Spotify ${path.split("?")[0]} ${res.status}`);
  return res;
}

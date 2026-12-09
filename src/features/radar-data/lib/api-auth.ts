import "server-only";
import { NextResponse } from "next/server";
import { RateLimiter, clientIp } from "@/shared/server/request-guard";
import { hashKey, verifyKey, type KeyRow } from "@/features/radar-data/lib/api-keys";

// /api/v1/radar-data 的金鑰驗證（Authorization: Bearer <金鑰>）。驗不過 401（不是後台那種 404）。
// 限流：每把金鑰每分鐘 PER_KEY_PER_MIN 次；金鑰錯誤的嘗試另外按 IP 限（亂猜的人很快就 429）。金鑰不放網址、不寫 log。

export const PER_KEY_PER_MIN = 30;
const keyLimiter = new RateLimiter(60_000, PER_KEY_PER_MIN);
const badLimiter = new RateLimiter(60_000, 20);

const headers = { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" };
const json = (body: unknown, status: number, extra: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { ...headers, ...extra } });

export const bearerOf = (h: Pick<Headers, "get">): string | null => /^Bearer\s+(\S+)$/i.exec(h.get("authorization") ?? "")?.[1] ?? null;

/** 驗證＋限流。通過回 { row }，否則回現成的錯誤 Response */
export function authorizeRadarApi(req: Request, now = Date.now()): { row: KeyRow } | { error: NextResponse } {
  // 金鑰放網址會留在瀏覽器紀錄、代理的 log 裡：直接拒絕，不接受 ?key=
  const q = new URL(req.url).searchParams;
  if (q.has("key") || q.has("api_key") || q.has("token")) return { error: json({ error: "Do not put the key in the URL. Send it as: Authorization: Bearer <key>" }, 400) };
  const key = bearerOf(req.headers);
  const row = key ? verifyKey(key, now) : null;
  if (!row) {
    if (badLimiter.limited(clientIp(req), now)) return { error: json({ error: "Too many failed attempts" }, 429, { "retry-after": "60" }) };
    return { error: json({ error: "Missing, invalid, expired or revoked API key" }, 401, { "www-authenticate": 'Bearer realm="radar-data"' }) };
  }
  if (keyLimiter.limited(hashKey(key!), now)) return { error: json({ error: `Rate limit: ${PER_KEY_PER_MIN} requests per minute` }, 429, { "retry-after": "60" }) };
  return { row };
}

/** 只給測試：沒有可重設的限流器，測試用不同金鑰／IP 避開 */
export { json as radarApiJson, headers as radarApiHeaders };

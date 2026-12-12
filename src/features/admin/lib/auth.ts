import "server-only";
import type { NextRequest } from "next/server";
import { SITE_URL } from "@/shared/site/site";
import { isTrustedHost, isTrustedLocalPeer } from "@/features/admin/lib/peer";

// 站長後台的門禁（TODO A1）。proxy.ts 先擋一次，頁面／API 裡再各自呼叫一次（proxy 不能當唯一防線）。
// 1. 本機請求直接放行：經過 Cloudflare 進來的一定帶 cf-connecting-ip／cf-ipcountry（Cloudflare 自己加，外面拿不掉），
//    跟 /api/reports 同一個判斷。
// 2. 外部請求：Cloudflare Access 會帶 Cf-Access-Jwt-Assertion，這裡再驗一次（RS256 簽章、iss、aud、exp、email），
//    萬一 Access 規則被誤刪，後台也不會開著。不用 jose：WebCrypto 就夠（不能手動 pnpm add）。
//    設定在 .env.local：CF_ACCESS_TEAM（xxx.cloudflareaccess.com 的 xxx）、CF_ACCESS_AUD、ADMIN_EMAIL。沒設＝外部一律擋。
// 驗不過一律 404（不是 401），不讓外人知道有後台。

type HeaderLike = Pick<Headers, "get">;

// 2026-12-04 資安檢查：只看「沒有 Cloudflare 標頭」不夠——前門監聽所有網卡，區網裡任何裝置直連 :3000 也沒有那兩個標頭，就會被當站長。
// 所以還要看前門蓋上的真實對端位址（features/admin/lib/peer.ts）：loopback、Tailscale、ADMIN_LOCAL_NETS 才算本機。
export function isLocalRequest(h: HeaderLike): boolean {
  // 還要看 Host（健檢 §5.4-B）：外面的網域被改指到 127.0.0.1（DNS rebinding）時，瀏覽器送的 Host 會是那個網域，不是自己人的名字
  return !h.get("cf-connecting-ip") && !h.get("cf-ipcountry") && isTrustedLocalPeer(h) && isTrustedHost(h.get("host"));
}

export type AccessConfig = { team: string; aud: string; email: string };

function envConfig(): AccessConfig | null {
  const team = process.env.CF_ACCESS_TEAM?.trim();
  const aud = process.env.CF_ACCESS_AUD?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return team && aud && email ? { team, aud, email } : null;
}

// ── 公鑰快取：一小時；遇到不認得的 kid 最多每分鐘重抓一次（Cloudflare 會輪替金鑰）
type Jwk = JsonWebKey & { kid?: string };
let keyCache: { team: string; keys: Map<string, CryptoKey>; fetchedAt: number } | null = null;

async function loadKeys(team: string, now: number): Promise<Map<string, CryptoKey>> {
  const res = await fetch(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  const map = new Map<string, CryptoKey>();
  for (const jwk of keys) {
    if (!jwk.kid || jwk.kty !== "RSA") continue;
    map.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  keyCache = { team, keys: map, fetchedAt: now };
  return map;
}

// 過了一小時、認得的 kid：先用舊公鑰驗、同時在背景更新（2026-12-03）。以前過期那一次要等 Cloudflare（逾時 5 秒），
// 整個後台（proxy 驗一次、頁面再驗一次）都卡在那裡；Cloudflare 輪替金鑰時舊的會並存一陣子，晚一次更新不影響。
// 不認得的 kid（可能是剛輪替的新金鑰）照舊要等著抓，最多每分鐘一次。同時進來的更新共用同一次請求
let keyRefresh: Promise<unknown> | null = null;
function refreshKeysInBackground(team: string, now: number) {
  keyRefresh ??= loadKeys(team, now)
    .catch(() => {})
    .finally(() => {
      keyRefresh = null;
    });
}

// 舊公鑰最多只能用到 6 小時（2026-12-03 資安檢查）：背景更新如果一直失敗，fetchedAt 就停在舊時間，
// 超過 6 小時一律等著重抓，抓不到就丟例外 → verifyAccessJwt 回 false（fail closed，寧可擋掉站長也不無限期信任舊金鑰）
const KEY_FRESH_MS = 3_600_000;
const KEY_STALE_MAX_MS = 6 * 3_600_000;

async function getKey(team: string, kid: string, now: number): Promise<CryptoKey | undefined> {
  const c = keyCache?.team === team ? keyCache : null;
  if (c?.keys.has(kid)) {
    const age = now - c.fetchedAt;
    if (age < KEY_FRESH_MS) return c.keys.get(kid);
    if (age < KEY_STALE_MAX_MS) {
      refreshKeysInBackground(team, now);
      return c.keys.get(kid);
    }
    return (await loadKeys(team, now)).get(kid);
  }
  if (c && now - c.fetchedAt < 60_000) return undefined;
  return (await loadKeys(team, now)).get(kid);
}

// 原生的 base64url 解碼（2026-11-30，新技術第三輪；Node 22+）：不用先換字元、atob 再逐字轉回位元組。
// 這支只在伺服器跑（proxy、頁面、API），不用管瀏覽器支援；字元不對會丟例外，verifyAccessToken 的 try 會接住回 null
const b64url = (s: string) => Uint8Array.fromBase64(s, { alphabet: "base64url" });
const decodeJson = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s))) as Record<string, unknown>;

/** 驗過的 JWT 內容（登入紀錄用）：sub＝Cloudflare 的使用者 id、iat＝這次登入的時間（秒） */
export type AccessClaims = { email: string; sub: string; iat: number; country?: string };

/**
 * 驗 Cloudflare Access 的 JWT（簽章、iss、aud、exp、nbf），過了回 claims、任何一步不對回 null（不丟例外）。
 * email 要不要放行由呼叫端的 emailOk 決定（email 已轉小寫）：後台只認站長本人，/radar-data 另有自己的 app（aud）跟規則。
 */
export async function verifyAccessToken(
  token: string,
  cfg: { team: string; aud: string },
  emailOk: (email: string) => boolean,
  now = Date.now(),
): Promise<AccessClaims | null> {
  try {
    const [h, p, sig] = token.split(".");
    if (!h || !p || !sig) return null;
    const header = decodeJson(h);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const key = await getKey(cfg.team, header.kid, now);
    if (!key) return null;
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const claims = decodeJson(p);
    const sec = now / 1000;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const valid =
      claims.iss === `https://${cfg.team}.cloudflareaccess.com` &&
      aud.includes(cfg.aud) &&
      typeof claims.exp === "number" && claims.exp > sec &&
      (typeof claims.nbf !== "number" || claims.nbf <= sec + 60) &&
      typeof claims.email === "string" && emailOk(claims.email.toLowerCase());
    if (!valid) return null;
    return {
      email: (claims.email as string).toLowerCase(),
      sub: typeof claims.sub === "string" ? claims.sub : "",
      iat: typeof claims.iat === "number" ? claims.iat : Math.floor(sec),
      country: typeof claims.country === "string" ? claims.country : undefined,
    };
  } catch {
    return null;
  }
}

const verifyAdminClaims = (token: string, cfg: AccessConfig, now = Date.now()) =>
  verifyAccessToken(token, cfg, (email) => email === cfg.email, now);

export async function verifyAccessJwt(token: string, cfg: AccessConfig, now = Date.now()): Promise<boolean> {
  return (await verifyAdminClaims(token, cfg, now)) !== null;
}

/**
 * 家裡 IP 白名單（2026-11-26 使用者：「目前後台就鎖家裡的 IP，筆電用 VPN 進來」）：
 * .env.local 的 ADMIN_ALLOW_IPS（逗號分隔，完全相同才算），比對 Cloudflare 帶的 cf-connecting-ip（外面偽造不了，Cloudflare 會蓋掉）。
 * 家用寬頻的 IP 會變：變了就外網進不去，筆電改走 Tailscale 直連桌機（沒經過 Cloudflare＝本機請求）或更新 env 後重啟。
 * Cloudflare Access 設好之後這個可以留著當第二條路，或清空。
 */
function isAllowedIp(h: HeaderLike): boolean {
  const ip = h.get("cf-connecting-ip")?.trim();
  if (!ip) return false;
  const list = (process.env.ADMIN_ALLOW_IPS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.includes(ip);
}

/** 站長是怎麼進來的（登入紀錄用）。access＝Cloudflare 登入（有信箱）、ip＝家裡 IP、local＝桌機本機／Tailscale 直連 */
export type AdminIdentity =
  | { via: "access"; email: string; session: string; country?: string }
  | { via: "ip"; ip: string }
  | { via: "local" };

/** 是站長就回身分、不是回 null。有 Cloudflare 登入的優先（才知道是誰），再看本機、家裡 IP */
export async function whoIsAdmin(h: HeaderLike): Promise<AdminIdentity | null> {
  const cfg = envConfig();
  const token = h.get("cf-access-jwt-assertion");
  if (cfg && token) {
    const c = await verifyAdminClaims(token, cfg);
    if (c) return { via: "access", email: c.email, session: `${c.sub}:${c.iat}`, country: c.country ?? h.get("cf-ipcountry") ?? undefined };
  }
  if (isLocalRequest(h)) return { via: "local" };
  if (isAllowedIp(h)) return { via: "ip", ip: h.get("cf-connecting-ip")!.trim() };
  return null;
}

export async function isAdmin(h: HeaderLike): Promise<boolean> {
  return (await whoIsAdmin(h)) !== null;
}

export const isAdminRequest = (req: NextRequest) => isAdmin(req.headers);

/**
 * 寫入類 API（POST /api/admin/*）的 CSRF 防護：Origin 一定要是自己的網站。
 * 外部只認 kbs0830.com；本機請求另外認 localhost／127.0.0.1（桌機上直接開後台）。
 * Sec-Fetch-Site 有帶就一定要是 same-origin。
 */
export function isSameOriginWrite(h: HeaderLike): boolean {
  const site = h.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = h.get("origin");
  if (!origin) return false;
  if (origin === SITE_URL) return true;
  if (!isLocalRequest(h)) return false;
  try {
    const { hostname, protocol } = new URL(origin);
    return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

/** 只給測試用：清掉公鑰快取 */
export const __resetKeyCache = () => { keyCache = null; keyRefresh = null; };

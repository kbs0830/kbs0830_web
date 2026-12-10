import "server-only";
import { isLocalRequest, verifyAccessToken } from "@/features/admin/lib/auth";

// /radar-data（雷達 CSV 給 @nkust.edu.tw 的 Google 帳號下載，2026-12-03，使用者：「登錄如果用@nkust.edu.tw結尾的google帳號！可以看到csv檔案（只有csv檔案下載）」）的門禁。
// Cloudflare 上是另一個 Access app（「kbs0830 雷達資料下載」，scripts/cf-access-radar-data.js 建的），只管 /radar-data、/en/radar-data、/api/radar-data，
// 原則＝email 網域 nkust.edu.tw ＋ 站長本人；跟「站長後台」那個 app 完全分開（不同 AUD）。
// 程式再驗一次（Access 規則被誤改也不會漏）：aud 一定要是這個 app 的、email 是 @nkust.edu.tw（完整網域）或站長本人。
// 反過來：這個 app 簽的 JWT 拿去打 /admin、/api/admin 會被 auth.ts 擋（後台要求 aud＝後台 app 且 email＝站長），測試有證明。
// 設定在 .env.local：CF_ACCESS_TEAM、ADMIN_EMAIL（跟後台共用）＋ CF_ACCESS_AUD_RADAR_DATA（新）。沒設＝外部一律擋。驗不過一律 404。

type HeaderLike = Pick<Headers, "get">;

export const NKUST_DOMAIN = "nkust.edu.tw";

/** email 是不是 @nkust.edu.tw（不分大小寫、完整網域比對：@evil-nkust.edu.tw、@nkust.edu.tw.evil.com、a@b@nkust.edu.tw 都不算） */
export function isNkustEmail(email: unknown): boolean {
  if (typeof email !== "string") return false;
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 && parts[0] !== "" && !/\s/.test(parts[0]) && parts[1] === NKUST_DOMAIN;
}

export type RadarDataConfig = { team: string; aud: string; adminEmail: string };

export function radarDataConfig(): RadarDataConfig | null {
  const team = process.env.CF_ACCESS_TEAM?.trim();
  const aud = process.env.CF_ACCESS_AUD_RADAR_DATA?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return team && aud && adminEmail ? { team, aud, adminEmail } : null;
}

export type RadarDataIdentity = { via: "local" } | { via: "nkust"; email: string } | { via: "owner"; email: string };

/** 可以看雷達資料頁／下載 CSV 就回身分、不行回 null。本機請求（沒經過 Cloudflare）照舊放行 */
export async function whoCanReadRadarData(h: HeaderLike, cfg: RadarDataConfig | null = radarDataConfig(), now = Date.now()): Promise<RadarDataIdentity | null> {
  const token = h.get("cf-access-jwt-assertion");
  if (cfg && token) {
    const c = await verifyAccessToken(token, cfg, (e) => e === cfg.adminEmail || isNkustEmail(e), now);
    if (c) return c.email === cfg.adminEmail ? { via: "owner", email: c.email } : { via: "nkust", email: c.email };
  }
  return isLocalRequest(h) ? { via: "local" } : null;
}

export async function canReadRadarData(h: HeaderLike): Promise<boolean> {
  return (await whoCanReadRadarData(h)) !== null;
}


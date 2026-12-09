import "server-only";
import { verifyAccessToken, whoIsAdmin } from "@/features/admin/lib/auth";

// 訪客統計排除站長（2026-12-08，使用者：「大改都做」；11/21～30 一次造訪 5 頁以上的多半是站長自己逛後台）。
// 以前只靠瀏覽器自己說「我是站長」（localStorage 的 kbs-not-me，進過後台才會設），伺服器沒有自己的判斷。
// 現在伺服器也判斷，只影響之後的紀錄，舊資料不動：
//   1. 路徑：/admin、/admin/*、/login、/login/* 本來就不是訪客頁（前端 VisitBeacon 只擋了 /admin，/login 沒擋）
//   2. 身分：請求本身證明是站長——Cloudflare Access 的登入 JWT（標頭或 CF_Authorization cookie）、
//      家裡 IP 白名單（ADMIN_ALLOW_IPS）、本機直連（同後台門禁 features/admin/lib/auth.ts 的 whoIsAdmin）
// 沒登入、也不在家裡 IP 的站長裝置認不出來，照舊靠 kbs-not-me 開關。不送任何資料到外部服務。

/** 站長專用的路徑（/demo/admin 是公開的示範頁，不在內） */
export function isOwnerPath(pathname: unknown): boolean {
  if (typeof pathname !== "string") return false;
  const p = pathname.split("?")[0].split("#")[0].toLowerCase().replace(/\/+$/, "");
  return p === "/admin" || p.startsWith("/admin/") || p === "/login" || p.startsWith("/login/");
}

function cookieValue(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/** 這個請求是不是站長本人（伺服器端判斷，不信前端自己說） */
export async function isOwnerRequest(h: Pick<Headers, "get">): Promise<boolean> {
  if (await whoIsAdmin(h)) return true;
  const team = process.env.CF_ACCESS_TEAM?.trim();
  const aud = process.env.CF_ACCESS_AUD?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const token = cookieValue(h.get("cookie"), "CF_Authorization");
  if (!team || !aud || !email || !token) return false;
  return (await verifyAccessToken(token, { team, aud }, (e) => e === email)) !== null;
}

import "server-only";
import { NextRequest, NextResponse, connection } from "next/server";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";
import { parseBatch, recordEvents } from "@/features/stats/lib/usage-events";
import { isOwnerRequest } from "@/features/stats/lib/owner";
import { isBrowserUA } from "@scripts/lib/bot-patterns.js";

// 匿名使用數據的收件口（2026-12-04）：UsageTracker 用 sendBeacon 一批一批送來（捲動深度、點擊、程式錯誤、停留區間、交通頁起訖站）。
// 只存「每天每個 key 一個總數」，不存 IP、UA、任何識別碼（features/stats/lib/usage-events.ts）；公開說明見 /privacy。
// 防線：沒經過 Cloudflare（測試、CI）或不是瀏覽器 UA 一律不記（跟 /api/web-vitals、/api/visitor-stats 同一條規則）；
// body 上限 4KB；每 IP 每分鐘 20 批；事件型別、欄位、路徑都是白名單，壞的那筆丟掉、其餘照收。
const limit = new RateLimiter(60_000, 20, 1200);
const MAX_BODY = 4096;

export async function POST(req: NextRequest) {
  await connection();
  if (!req.headers.get("cf-ipcountry") || !isBrowserUA(req.headers.get("user-agent") || "")) {
    return new NextResponse(null, { status: 204 });
  }
  if (limit.limited(clientIp(req))) return new NextResponse(null, { status: 429 });
  // 站長本人（登入 JWT、家裡 IP）的使用數據不記（2026-12-08，features/stats/lib/owner.ts）；後台、/login 的路徑 validPath 本來就擋
  if (await isOwnerRequest(req.headers)) return new NextResponse(null, { status: 204 });
  const body = await readLimitedJson(req, MAX_BODY);
  if (body === undefined) return new NextResponse(null, { status: 400 });
  const events = parseBatch(body);
  if (!events) return new NextResponse(null, { status: 400 });
  // await 都在上面；從這裡到寫檔是同步的，不會跟別的請求交錯（見 api/visitor-stats）
  recordEvents(events);
  return new NextResponse(null, { status: 204 });
}

import { NextResponse, type NextRequest } from "next/server";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";
import { recordSearch, recordSearchClick } from "@/features/stats/lib/site-search";
import { isBrowserUA } from "@scripts/lib/bot-patterns.js";

// Ctrl+K 站內搜尋字紀錄（2026-12-02）。body：{ q: 搜尋字, hit: boolean }＝停下打字後的一次搜尋（有沒有結果）；
// 或 { q, href: "/tools/xxx" }＝搜尋後點了哪一頁。規則跟 /api/feedback 一樣：只收從 Cloudflare 進來（cf-ipcountry）的真人瀏覽器，
// 本機測試、CI、爬蟲一律 204 不計；每個 IP 每分鐘最多 20 次、全站每分鐘 300 次（只在記憶體算，IP 不存檔）。
// 存什麼、不存什麼見 features/stats/lib/site-search.ts；字串過濾見 site-search-term.ts。
const limiter = new RateLimiter(60_000, 20, 300);

export async function POST(req: NextRequest) {
  if (!req.headers.get("cf-ipcountry") || !isBrowserUA(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  if (limiter.limited(clientIp(req))) return new NextResponse(null, { status: 429 });

  const body = (await readLimitedJson(req, 400)) as { q?: unknown; hit?: unknown; href?: unknown } | undefined;
  if (!body || typeof body.q !== "string") return new NextResponse(null, { status: 400 });
  if (typeof body.href === "string") recordSearchClick(body.q, body.href);
  else if (typeof body.hit === "boolean") recordSearch(body.q, body.hit);
  else return new NextResponse(null, { status: 400 });
  // 字不合格（太短、像個資）也回 204：不告訴對方哪裡被擋
  return new NextResponse(null, { status: 204 });
}

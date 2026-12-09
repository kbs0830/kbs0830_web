import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/features/admin/lib/auth";
import { canReadRadarData } from "@/features/radar-data/lib/access";

// 站長後台（TODO A1）＋雷達 CSV 下載頁（2026-12-03，@nkust.edu.tw 的 Google 帳號）：不是對的身分就直接 404，頁面連渲染都不跑。其他路徑不經過這裡（matcher）。
// 兩邊是各自的 Cloudflare Access app、各自的 AUD：後台只認站長（後台 AUD），/radar-data 認 nkust 網域或站長（雷達資料 AUD），互相不通用。
const isRadarData = (p: string) => /^(?:\/en)?\/radar-data(?:\/|$)/.test(p) || p === "/api/radar-data" || p.startsWith("/api/radar-data/");

export async function proxy(req: NextRequest) {
  const allowed = isRadarData(req.nextUrl.pathname) ? await canReadRadarData(req.headers) : await isAdminRequest(req);
  if (!allowed) return new NextResponse(null, { status: 404 });
  const res = NextResponse.next();
  res.headers.set("x-robots-tag", "noindex, nofollow");
  res.headers.set("cache-control", "private, no-store");
  return res;
}

export const config = {
  matcher: [
    "/admin", "/admin/:path*", "/api/admin/:path*",
    "/radar-data", "/radar-data/:path*", "/en/radar-data", "/en/radar-data/:path*", "/api/radar-data", "/api/radar-data/:path*",
  ],
};

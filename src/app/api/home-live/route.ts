import { NextResponse, connection, type NextRequest } from "next/server";
import { loadHomeLive } from "@/features/home/lib/home-live";

// 首頁桌機「02 Live · 仕組み」的即時格（2026-12-14）。首頁是純靜態頁，桌機才 mount 的 client 小島載入後打這支；手機不打。
// 讀檔、讀匯率快取、GitHub 熱圖快取都在 features/home/lib/home-live.ts。connection()：不然 build 時跑一次就凍結（CLAUDE.md）。
export async function GET(req: NextRequest) {
  await connection();
  const locale = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "zh-Hant";
  return NextResponse.json(await loadHomeLive(locale), { headers: { "cache-control": "no-store" } });
}

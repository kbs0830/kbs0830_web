import { NextResponse, connection, type NextRequest } from "next/server";
import { loadHomeLive, loadMarket } from "@/features/home/lib/home-live";

// 首頁桌機「02 Live · 仕組み」的即時格（2026-12-14）。首頁是純靜態頁，桌機才 mount 的 client 小島載入後打這支；手機不打。
// 讀檔、讀匯率快取、GitHub 熱圖快取都在 features/home/lib/home-live.ts。connection()：不然 build 時跑一次就凍結（CLAUDE.md）。
export async function GET(req: NextRequest) {
  await connection();
  const lang = req.nextUrl.searchParams.get("lang");
  const headers = { "cache-control": "no-store" };
  // 日文首頁沒有 02 Live，只有「今日市場氣氛」那張（2026-12-14 第四批）：?lang=ja&part=market 只回那一份
  if (req.nextUrl.searchParams.get("part") === "market") {
    const locale = lang === "ja" ? "ja" : lang === "en" ? "en" : "zh-Hant";
    return NextResponse.json({ at: Date.now(), market: loadMarket(locale) }, { headers });
  }
  return NextResponse.json(await loadHomeLive(lang === "en" ? "en" : "zh-Hant"), { headers });
}

import { NextResponse, connection, type NextRequest } from "next/server";
import { loadHomeLive, loadMarketLive } from "@/features/home/lib/home-live";

// 首頁桌機「02 Live · 仕組み」的即時格（2026-12-14）。首頁是純靜態頁，桌機才 mount 的 client 小島載入後打這支；手機不打。
// 讀檔、讀匯率快取、GitHub 熱圖快取都在 features/home/lib/home-live.ts。connection()：不然 build 時跑一次就凍結（CLAUDE.md）。
export async function GET(req: NextRequest) {
  await connection();
  const lang = req.nextUrl.searchParams.get("lang");
  const headers = { "cache-control": "no-store" };
  // 只回行情那一份（?part=market）：首頁 Hero 的行情列（全語言、手機桌機都有）、手機的氣氛句、日文首頁那張都打這個。數字是 3 分鐘快取的盤中價（market-live.ts）
  if (req.nextUrl.searchParams.get("part") === "market") {
    const locale = lang === "ja" ? "ja" : lang === "en" ? "en" : "zh-Hant";
    return NextResponse.json({ at: Date.now(), market: await loadMarketLive(locale) }, { headers });
  }
  return NextResponse.json(await loadHomeLive(lang === "en" ? "en" : "zh-Hant"), { headers });
}

import { NextResponse, type NextRequest } from "next/server";

// 舊網址 /tools/flight-time（2026-11-30 併進 /tools/airport-distance 的 #arrival）。
// 不用 next.config 的 redirects：舊連結帶的參數（from／to 是時區、dep、h、m…）要改成 t 前綴，
// 不然到了新頁會被機場距離當成機場代碼。分享出去的舊網址照樣打開同一個計算結果。
// Location 用相對網址：req.nextUrl.origin 在 server.js 後面是內部位址（實測轉到 http://localhost:3000），不能拿來組絕對網址（/go/[code] 同樣做法）
const KEYS = ["mode", "from", "to", "dep", "arr", "h", "m"];

export function GET(req: NextRequest) {
  const old = req.nextUrl.searchParams;
  const q = new URLSearchParams();
  for (const k of KEYS) {
    const v = old.get(k);
    if (v !== null) q.set(`t${k}`, v);
  }
  return new NextResponse(null, {
    status: 308,
    headers: { Location: `/tools/airport-distance${q.size ? `?${q}` : ""}#arrival` },
  });
}

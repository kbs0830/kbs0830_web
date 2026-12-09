import { NextResponse, connection, type NextRequest } from "next/server";
import { canReadRadarData } from "@/features/radar-data/lib/access";
import { readPublicRadarCsv } from "@/features/radar-data/lib/radar-csv";

// 雷達 CSV 公開版下載（給 @nkust.edu.tw 的 Google 帳號，/radar-data 的連結）：GET /api/radar-data?file=2026-12-03-flights.csv（或 daily-history.csv）。
// 沒有位置類欄位（icao24、起降地、最低高度、reports、squawk 已拿掉）。proxy.ts 先擋過一次，這裡再驗；驗不過一律 404。
const noStore = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  await connection();
  if (!(await canReadRadarData(req.headers))) return new NextResponse(null, { status: 404 });
  const name = req.nextUrl.searchParams.get("file") ?? "";
  const body = readPublicRadarCsv(name);
  if (!body) return new NextResponse(null, { status: 404, headers: noStore });
  return new NextResponse(new Uint8Array(body), {
    headers: {
      ...noStore,
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="radar-${name}"`,
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

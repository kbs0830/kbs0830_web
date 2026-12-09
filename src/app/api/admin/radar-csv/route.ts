import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminRequest } from "@/features/admin/lib/auth";
import { readRadarCsv, readRadarTrack } from "@/features/radar-data/lib/radar-csv";

// 雷達每小時 CSV 下載（/admin/radar-csv 的連結）：GET /api/admin/radar-csv?file=2026-12-03-flights.csv。
// proxy.ts 已經擋過一次，這裡再驗一次；不是站長一律 404（跟其他後台 API 一樣不透露存在）。
const noStore = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  await connection();
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const name = req.nextUrl.searchParams.get("file") ?? "";
  const body = readRadarCsv(name) ?? readRadarTrack(name); // 航跡點檔（有座標）只有這個後台 API 讀得到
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

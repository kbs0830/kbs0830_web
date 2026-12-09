import { NextResponse, connection } from "next/server";
import { loadBikes } from "@/features/kaohsiung-transit-live/lib/kaohsiung-live";
import { nearRows } from "@/features/kaohsiung-transit-live/lib/khh-bike";

// 「離我最近」用：全市 YouBike 站名、座標與可借可還（跟頁面同一份快取，3 分鐘；不會多打 TDX）。
// 這支沒有任何參數：使用者的位置只在瀏覽器裡跟這份清單比對，不會送到伺服器。外部資料，一開頭 await connection()。
const NO_STORE = { "cache-control": "no-store" };

export async function GET() {
  await connection();
  const c = await loadBikes();
  if (!c) return NextResponse.json({ error: "unavailable" }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ updatedAt: c.value.updatedAt, stale: c.stale, rows: nearRows(c.value) }, { headers: NO_STORE });
}

import { NextResponse, connection } from "next/server";
import { getJpyRate } from "@/features/jpy/lib/jpy-rate";

// 日圓匯率作品頁的即時牌價＋近 90 天走勢（TODO D2）。伺服器端抓、記憶體快取（features/jpy/lib/jpy-rate.ts）。

export async function GET() {
  // 先 connection()：不然 build 時 Next 會試著預先產生，真的去打台銀／玉山／Yahoo、又在預先產生結束時被中斷
  await connection();
  const r = await getJpyRate();
  return NextResponse.json(r ?? { banks: [], trend: [] }, { headers: { "cache-control": "no-store" } });
}

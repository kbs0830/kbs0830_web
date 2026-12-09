import { NextResponse, connection } from "next/server";
import { getAirQuality } from "@/features/now/lib/air-quality";

// 空氣品質作品頁的「高雄現在」（TODO D5）。伺服器 30 分鐘跟 Open-Meteo 抓一次，用環境部公式算 AQI（features/now/lib/air-quality.ts）。

export async function GET() {
  // 先 connection()：不然 build 時 Next 會試著預先產生，真的去打 Open-Meteo、又在預先產生結束時被中斷（每次部署 log 都一行「抓不到」）
  await connection();
  const r = await getAirQuality();
  return NextResponse.json(r ? { ...r.value, fetchedAt: r.at, stale: r.stale } : { aqi: null }, { headers: { "cache-control": "no-store" } });
}

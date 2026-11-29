import { NextResponse, connection } from "next/server";
import { getWeather } from "@/lib/live/weather";

// 頁尾 LocalClock 讀的高雄／福岡天氣（TODO D3）。伺服器 30 分鐘跟 Open-Meteo 抓一次（lib/live/weather.ts）。

export async function GET() {
  // 先 connection()：不然 build 時 Next 會試著預先產生，真的去打 Open-Meteo、又在預先產生結束時被中斷
  await connection();
  const w = await getWeather();
  return NextResponse.json(w ? { cities: w.value, at: w.at } : { cities: [] }, { headers: { "cache-control": "no-store" } });
}

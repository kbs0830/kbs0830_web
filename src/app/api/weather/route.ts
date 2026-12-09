import { NextResponse, connection } from "next/server";
import { getWeather } from "@/features/japan-weather/lib/weather";

// 首頁天空同步（features/home/lib/sky.ts）讀的高雄天氣（TODO D3；頁尾的時鐘＋天氣 2026-12-08 拿掉，跟連絡先的航線時鐘重複）。伺服器 30 分鐘跟 Open-Meteo 抓一次（features/japan-weather/lib/weather.ts）。

export async function GET() {
  // 先 connection()：不然 build 時 Next 會試著預先產生，真的去打 Open-Meteo、又在預先產生結束時被中斷
  await connection();
  const w = await getWeather();
  // 大阪、東京（2026-12-02）是給天氣穿搭頁用的，頁尾只要高雄、福岡
  return NextResponse.json(w ? { cities: w.value.filter((c) => c.id === "kh" || c.id === "fk"), at: w.at } : { cities: [] }, { headers: { "cache-control": "no-store" } });
}

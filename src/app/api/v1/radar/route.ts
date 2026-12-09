import { connection } from "next/server";
import { apiJson } from "@/features/developers/lib/public-api";
import { apiRadar } from "@/features/radar/lib/radar-api";

// 公開版雷達統計（2026-12-03）：現在幾架、今天／近 7 天架次、航空公司、在線率。
// 資料邏輯跟網站自用的 /api/radar 同一份（features/radar/lib/radar-api.ts），但欄位用白名單挑，沒有座標、距離、涵蓋範圍、icao24。
// 同步讀檔要先 connection()，不然 build 時會把當下的數字凍結（CLAUDE.md：Cache Components）；快取 60 秒（比其他端點的 1 小時短）。
export async function GET() {
  await connection();
  return apiJson(apiRadar(), 200, 60);
}

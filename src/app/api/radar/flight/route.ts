import { NextResponse, connection } from "next/server";
import { dataFile } from "@/shared/server/data-file";
import { clientIp, RateLimiter } from "@/shared/server/request-guard";
import { lookupFlight, readIndex } from "@scripts/lib/radar-callsigns.js";

// 自家雷達「航班號查詢」（2026-12-09）：/radar 的查詢小區塊用。GET ?q=CI104 → 這班在記錄的 N 天中有 M 天被收到、最近一次哪天。
// 資料是 scripts/lib/radar-callsigns.js 的輕量索引（data/radar-callsigns.json：日期 → 商用航班呼號，留 120 天），雷達輪詢時順便記。
// ⚠️ 隱私：只回日期與天數——沒有時間（到分鐘）、位置、高度、ICAO 位址、註冊號；私人機（註冊號當呼號）根本不在索引裡。
// 限流：每個 IP 每分鐘 30 次（一個人手動查不會碰到；擋的是把整份索引一班一班掃出來）。
const perIp = new RateLimiter(60_000, 30, 600);
const indexFile = () => dataFile("RADAR_CALLSIGNS_FILE", "radar-callsigns.json");

export async function GET(req: Request) {
  await connection(); // 同步讀檔：不加這行 build 時會把當下的內容凍結
  const headers = { "cache-control": "no-store" };
  if (perIp.limited(clientIp(req))) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 20);
  const r = lookupFlight(readIndex(indexFile()), q);
  if (!r) return NextResponse.json({ error: "bad_flight" }, { status: 400, headers });
  return NextResponse.json(r, { headers });
}

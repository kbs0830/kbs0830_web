import { NextResponse, connection } from "next/server";
import { seatsTo, STATION_IDS } from "@/features/thsr/lib/seats";
import { tdxCached, tdxConfigured } from "@/shared/tdx/client";

// 高鐵剩餘座位（小工具 /tools/thsr 的「剩餘座位」分頁）：?from=起站ID&to=訖站ID（TDX StationID，例 1000＝台北、1070＝左營）。
// 資料：TDX 即時剩餘座位狀態，每個起站快取 3 分鐘（這把金鑰每分鐘只有 5 次額度、整個網站共用；12 站全被查過也每分鐘 ≤ 4 次）；掛掉時給上一次的資料並標 stale。
// 讀即時資料，開頭 await connection()。回 { updated, stale, trains:[{no,dep,std,biz}] }。
const NO_STORE = { "cache-control": "no-store" };
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });
const IDS: readonly string[] = STATION_IDS;

export async function GET(req: Request) {
  await connection();
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from") ?? "";
  const to = sp.get("to") ?? "";
  if (!IDS.includes(from) || !IDS.includes(to) || from === to) return err("bad-station", 400);
  if (!tdxConfigured()) return err("unavailable", 503);
  const hit = await tdxCached<unknown>(`thsr-seats-${from}`, 180_000, `/v2/Rail/THSR/AvailableSeatStatusList/${from}`);
  if (!hit) return err("unavailable", 503);
  try {
    return NextResponse.json({ ...seatsTo(hit.value, to), stale: hit.stale, fetchedAt: hit.at }, { headers: NO_STORE });
  } catch {
    return err("unavailable", 503);
  }
}

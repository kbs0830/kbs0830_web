import { NextResponse, connection } from "next/server";
import { getDay } from "@/lib/tra/timetable-source";
import { getLiveBoard } from "@/lib/tra/live";
import { runningTrains, stationBoard, trainLive } from "@/lib/tra/live-answer";
import { trainSummary, stationName } from "@/lib/tra/crossing-answer";
import { STATION_NAMES } from "@/lib/tra/network-data";
import { twStamp } from "@/lib/format";

// 台鐵即時誤點（小工具 /tools/tra 的「即時」分頁）。資料：交通部 TDX 運輸資料流通服務 v3/Rail/TRA/TrainLiveBoard（全站共用、快取 3 分鐘）＋今天的班表。
//   ?train=車次 → 這班車目前在哪、誤點幾分、沿途預計時間
//   ?station=車站代碼 → 該站接下來 90 分鐘的車與預計時間
//   都沒給 → 全線正在跑的車（含誤點）
// 一律今天（台灣時間）。外部資料，一開頭 await connection()。
const NO_STORE = { "cache-control": "no-store" };
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  await connection();
  const sp = new URL(req.url).searchParams;
  const nowMs = Date.now();
  const date = twStamp(nowMs).slice(0, 10);
  const nowMin = (nowMs - Date.parse(`${date}T00:00:00+08:00`)) / 60_000;

  const [day, live] = await Promise.all([getDay(date).catch(() => null), getLiveBoard().catch(() => null)]);
  if (!day) return err("unavailable", 503);
  const models = day.data.models;
  const meta = { date, live: live !== null, dataTime: live?.board.updatedAt ?? null, stale: live?.stale ?? false, scheduleStale: day.stale };

  const trainQ = sp.get("train");
  if (trainQ !== null) {
    const no = trainQ.trim().replace(/^0+(?=\d)/, "");
    if (!/^\d{1,4}$/.test(no)) return err("bad-train", 400);
    const m = models.find((x) => x.no === no);
    if (!m) return err("no-train", 404);
    return NextResponse.json({ ...meta, nowMin, train: trainSummary(m), ...trainLive(m, live?.board ?? null, nowMin) }, { headers: NO_STORE });
  }

  const st = sp.get("station");
  if (st !== null) {
    if (!/^\d{4}$/.test(st) || !(st in STATION_NAMES)) return err("bad-station", 400);
    return NextResponse.json({ ...meta, nowMin, station: stationName(st), rows: stationBoard(models, live?.board ?? null, st, nowMin) }, { headers: NO_STORE });
  }

  // 沒有即時資料（TDX 掛了、額度用完、超過 10 分鐘沒更新）：照樣回 200＋live:false、空清單，畫面顯示說明。
  // 不回 503：分頁沒打開也會先抓一次，5xx 會變成每個訪客瀏覽器主控台裡的錯誤。
  if (!live) return NextResponse.json({ ...meta, nowMin, trains: [] }, { headers: NO_STORE });
  return NextResponse.json({ ...meta, nowMin, trains: runningTrains(models, live.board, nowMin) }, { headers: NO_STORE });
}

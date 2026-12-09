import { NextResponse, connection } from "next/server";
import { getDay } from "@/features/tra/lib/timetable-source";
import { answerCrossing } from "@/features/tra/lib/crossing-answer";
import { getLiveBoard } from "@/features/tra/lib/live";
import { applyLive } from "@/features/tra/lib/live-model";
import { twStamp } from "@/shared/format";

// 台鐵交會查詢（小工具 /tools/tra 的「交會」分頁）：?train=車次&date=YYYY-MM-DD（沒給＝台灣今天）。
// 班表抓自政府資料開放平臺（見 features/tra/lib/timetable-source.ts），伺服器算好交會，回 { date, updated, stale, train, events, compared }。
// 同步讀快取之外會連外抓檔，所以一開頭 await connection()，不讓 build 時跑一次就凍結。
const NO_STORE = { "cache-control": "no-store" };
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  await connection();
  const sp = new URL(req.url).searchParams;
  const no = (sp.get("train") ?? "").trim().replace(/^0+(?=\d)/, "");
  if (!/^\d{1,4}$/.test(no)) return err("bad-train", 400);
  const date = sp.get("date") ?? twStamp(Date.now()).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return err("bad-date", 400);

  // 只收「今天前一天～往後 60 天」：快取與磁碟備份的 key 是日期，不限範圍的話亂填日期會讓記憶體裡的項目一直變多
  const today = twStamp(Date.now()).slice(0, 10);
  const day = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  if (date < day(-1) || date > day(60)) return err("unavailable", 503);

  const hit = await getDay(date).catch(() => null);
  if (!hit) return err("unavailable", 503);
  // 查的是今天：套上 TDX 即時誤點（features/tra/lib/live.ts），交會改依「表定＋目前誤點」推算；抓不到或不是今天就照表定
  let models = hit.data.models;
  let live: { used: boolean; applied: number; dataTime: number | null; stale: boolean } = { used: false, applied: 0, dataTime: null, stale: false };
  if (date === today) {
    const board = await getLiveBoard().catch(() => null);
    if (board) {
      const nowMin = (Date.now() - Date.parse(`${today}T00:00:00+08:00`)) / 60_000;
      const r = applyLive(models, board.board, nowMin);
      models = r.models;
      live = { used: r.applied > 0, applied: r.applied, dataTime: board.board.updatedAt, stale: board.stale };
    }
  }
  const ans = answerCrossing(models, no);
  if (!ans) return err("no-train", 404);
  return NextResponse.json({ date, updated: hit.data.day.updated, stale: hit.stale, live, ...ans }, { headers: NO_STORE });
}

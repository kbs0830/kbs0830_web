import "server-only";
import { twStamp } from "@/shared/format";
import { tdxCached, tdxSaving } from "@/shared/tdx/client";
import { LIVE_MAX_AGE_MS, parseLiveBoard, type LiveBoard } from "./live-model";
import { runningTrains } from "./live-answer";
import { getDay, type DayData } from "./timetable-source";
import type { LiveListResp, LiveMeta } from "./live-types";

// 台鐵即時誤點的取得（2026-12-03）：TDX v3/Rail/TRA/TrainLiveBoard 一次回全線，來源每 60 秒更新。
// 快取 3 分鐘＝全站最多每 3 分鐘 1 次呼叫，不管多少訪客同時查（使用者 2026-12-03：「更新頻率不要太高，太高像是在攻擊API!大概3MIN吧?」；來源本身每 60 秒更新，TDX 額度每分鐘 5 次）。
// 掛掉給上一次的資料；超過 10 分鐘沒更新的視為沒有即時資料（回 null，呼叫端照表定）。
export const LIVE_TTL_MS = 180_000;

export async function getLiveBoard(): Promise<{ board: LiveBoard; stale: boolean } | null> {
  // 省點數期間（2026-12-13，見 scripts/lib/tdx-saving.js）不抓：這份看板超過 LIVE_MAX_AGE_MS 就不顯示，抓了也是白打；頁面走表定＋「省點數中」說明
  if (tdxSaving()) return null;
  const hit = await tdxCached("tra-live", LIVE_TTL_MS, "/v3/Rail/TRA/TrainLiveBoard", parseLiveBoard);
  if (!hit) return null;
  if (Date.now() - hit.value.updatedAt > LIVE_MAX_AGE_MS) return null;
  return { board: hit.value, stale: hit.stale };
}

export type LiveContext = { meta: LiveMeta; models: DayData["models"]; board: LiveBoard | null };

/** 現在（台灣時間今天）的班表＋即時看板；班表抓不到回 null。呼叫端先 await connection()（/api/tra/live 與 /tools/tra 第一屏共用，2026-12-04） */
export async function liveContext(): Promise<LiveContext | null> {
  const nowMs = Date.now();
  const date = twStamp(nowMs).slice(0, 10);
  const nowMin = (nowMs - Date.parse(`${date}T00:00:00+08:00`)) / 60_000;
  const [day, live] = await Promise.all([getDay(date).catch(() => null), getLiveBoard().catch(() => null)]);
  if (!day) return null;
  const meta = { date, nowMin, live: live !== null, dataTime: live?.board.updatedAt ?? null, stale: live?.stale ?? false, scheduleStale: day.stale };
  return { meta, models: day.data.models, board: live?.board ?? null };
}

/** 全線概況（沒有即時資料時是空清單＋live:false） */
export function liveListOf(ctx: LiveContext): LiveListResp {
  return { ...ctx.meta, trains: ctx.board ? runningTrains(ctx.models, ctx.board, ctx.meta.nowMin) : [] };
}

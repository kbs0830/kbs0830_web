import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminRequest } from "@/features/admin/lib/auth";
import { loadWorkersShared } from "@/features/admin/lib/workers";

// 工人看板的資料（2026-12-02）：/admin/workers 每 15 秒抓一次。即時讀 dispatch.json、git、測試排隊、部署紀錄（loadWorkersShared：同時的請求共用、5 秒內回上一份，git 的做法見 workers.ts 開頭）。
// 只有站長能用，別人 404（跟其他 /api/admin/* 一樣）。
export async function GET(req: NextRequest) {
  await connection();
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  return NextResponse.json(await loadWorkersShared(), { headers: { "cache-control": "private, no-store" } });
}

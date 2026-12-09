import { NextResponse, connection } from "next/server";
import { getTopListening } from "@/features/now/lib/spotify-top";

// 近 4 週最常聽的歌手跟歌（TODO D9，2026-11-29）。伺服器端快取 6 小時；沒授權或 Spotify 掛了回 {}（頁面不顯示那一塊）。
export async function GET() {
  await connection(); // 每次即時讀快取，不能在 build 時凍結
  const top = await getTopListening();
  return NextResponse.json(top ?? {}, { headers: { "cache-control": "public, max-age=300" } });
}

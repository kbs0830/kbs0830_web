import { NextResponse } from "next/server";
import { warmChatModel } from "@/features/ai/lib/ollama";
import { warmRetrieval } from "@/features/ai/lib/retrieve";

// /ask 頁面一打開就呼叫：把聊天模型載進 GPU、把知識庫向量算好（冷啟動各要幾十秒），訪客打字的時候就在暖機。
// 不收任何資料。全站 3 分鐘最多真的暖一次（模型 keep_alive 10 分鐘，3 分鐘內一定還在），其餘直接回 ok。
// 自己人的工具（UA 有 kbs0830-，例如部署後對正式站跑的 320px 檢查 scripts/overflow-check.ps1）會打開 /ask：不暖機，
// 不然一天部署幾十次、每次都把模型載進 GPU 佔 10 分鐘。被偽造也只是少暖一次，沒有別的影響
let lastWarm = 0;

export async function POST(req: Request) {
  if (req.headers.get("user-agent")?.includes("kbs0830-")) return NextResponse.json({ ok: true, skipped: true });
  const now = Date.now();
  if (now - lastWarm < 180_000) return NextResponse.json({ ok: true, skipped: true });
  lastWarm = now;
  const [chat, retrieval] = await Promise.all([warmChatModel(), warmRetrieval()]);
  if (!chat) lastWarm = 0; // 失敗了，下一個訪客再試
  // AI 沒開（Ollama 沒在跑）也回 200＋ok:false：暖機是背景動作，回 503 會讓每個訪客的 console 多一行紅字（2026-12-01 Chrome 檢查）
  return NextResponse.json({ ok: chat, retrieval }, { headers: { "cache-control": "no-store" } });
}

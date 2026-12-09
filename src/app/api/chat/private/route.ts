import { NextResponse, type NextRequest } from "next/server";
import { clientIp, RateLimiter, readLimitedJson } from "@/shared/server/request-guard";
import { ollamaToTextStream } from "@/features/ai/lib/chat-input";
import { DOC_SYSTEM_PROMPT, MAX_BODY_BYTES, NOT_FOUND_ANSWER, buildDocPrompt, chunkDocument, parsePrivateBody } from "@/features/ai/lib/doc-qa";
import { pickPassages } from "@/features/ai/lib/doc-qa-server";
import { CHAT_MODEL, OLLAMA_URL } from "@/features/ai/lib/ollama";

// 私有文件問答示範（H8，2026-11-30）：POST /api/chat/private  body: { doc, question }
// 訪客貼的文件**只存在這個請求的記憶體裡**：不存檔、不寫提問紀錄（不像 /api/chat 會記問題）、不記 IP。回應是純文字串流，
// `x-passages` 標頭是用到的段落索引（JSON，瀏覽器用同一份 chunkDocument 把原文標出來）。
// 限流比「問我」嚴：文件越長越吃 GPU。每個 IP 10 分鐘 8 次、全站每小時 100 次、同時只處理 1 個。

const TIMEOUT_MS = 120_000;
const perIp = new RateLimiter(600_000, 8);
const sitewide = new RateLimiter(3600_000, 100);
let active = 0;

const headers = { "cache-control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function POST(req: NextRequest) {
  const parsed = parsePrivateBody(await readLimitedJson(req, MAX_BODY_BYTES));
  if ("error" in parsed) return fail(parsed.error, 400);
  if (perIp.limited(clientIp(req)) || sitewide.limited("all")) return fail("問太多次了，休息一下再問", 429);
  if (active >= 1) return fail("現在有人在試，請幾秒後再試", 503);
  active++;
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      active--;
    }
  };
  const signal = AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), req.signal]);
  try {
    const chunks = chunkDocument(parsed.doc);
    const picked = await pickPassages(chunks, parsed.question, 3, signal);
    const passHeader = { ...headers, "x-passages": JSON.stringify(picked) };
    if (picked.length === 0) {
      release();
      return new Response(NOT_FOUND_ANSWER, { headers: { ...passHeader, "content-type": "text/plain; charset=utf-8" } });
    }
    const upstream = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal,
      body: JSON.stringify({
        model: CHAT_MODEL,
        stream: true,
        keep_alive: "10m",
        options: { temperature: 0.2, num_predict: 350, num_ctx: 4096 },
        messages: [
          { role: "system", content: DOC_SYSTEM_PROMPT },
          { role: "user", content: buildDocPrompt(picked.map((i) => chunks[i]), parsed.question) },
        ],
      }),
    });
    if (!upstream.ok || !upstream.body) {
      release();
      return fail("AI 暫時無法使用", 502);
    }
    // 答完（或中斷）要把名額還回去
    const text = ollamaToTextStream(upstream.body).pipeThrough(new TransformStream({ flush: release }));
    signal.addEventListener("abort", release, { once: true });
    return new Response(text, { headers: { ...passHeader, "content-type": "text/plain; charset=utf-8", "x-accel-buffering": "no" } });
  } catch {
    release();
    return fail("AI 暫時無法使用", 503);
  }
}

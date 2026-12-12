// 伺服器啟動時跑一次（Next.js instrumentation）。目前只用來開背景記錄器：
//   - 小港機場延誤統計（決策表 J3，features/airports/lib/airport-delay-recorder.ts），每 20 分鐘記一次看板
// build、next dev 都不開；正式環境設 AIRPORT_DELAY_RECORDER=0 可以關（3200 測試用）。
//   - onRequestError（TODO Q4，2026-11-27）：頁面 render、API、Server Action 在伺服器端出錯時記到 logs/errors.log
//     （features/ops/lib/server-errors.ts），後台 /admin/ops 看得到、watchdog 同一種錯誤 1 小時內 5 次以上寄信
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  // 對外請求 log（2026-12-13，shared/server/outbound-log.ts）：伺服器端每次真的連出去的 fetch 寫一行 logs/outbound/YYYY-MM-DD.jsonl。
  // 最先裝：後面的記錄器一開就會 fetch。next dev 不裝（cwd/logs 可能是正式站的）；OUTBOUND_LOG=0 可關
  if (process.env.NODE_ENV === "production" && process.env.OUTBOUND_LOG !== "0") {
    const { installOutboundLog } = await import("@/shared/server/outbound-log");
    installOutboundLog();
  }
  // 本地 AI 開機預熱（TODO H1，2026-11-27）：部署重啟後 1 分鐘，先把聊天模型載進 GPU、算好知識庫向量，
  // 第一個問 /ask 的訪客就不用等一分鐘冷啟動。只有正式環境（next start／server.js）跑；Ollama 沒開就安靜略過。
  // unref：不要讓這個計時器擋住 process 結束。
  if (process.env.NODE_ENV === "production" && process.env.OLLAMA_PREWARM !== "0") {
    setTimeout(() => {
      void (async () => {
        try {
          const { warmChatModel } = await import("@/features/ai/lib/ollama");
          const { warmRetrieval } = await import("@/features/ai/lib/retrieve");
          await Promise.all([warmChatModel(), warmRetrieval()]);
        } catch {} // Ollama 沒開就安靜略過
      })();
    }, 60_000).unref();
  }
  // 國道路況歷史（2026-12-07，features/freeway/lib/recorder.ts）：沒人看頁面時也維持 5 分鐘一筆；跟頁面共用同一份快取，TDX 用量不變。測試站的 DATA_DIR 是暫存區；FREEWAY_RECORDER=0 可關
  if (process.env.NODE_ENV === "production" && process.env.FREEWAY_RECORDER !== "0") {
    const { startFreewayRecorder } = await import("@/features/freeway/lib/recorder");
    startFreewayRecorder();
  }
  // 機場延誤記錄器也只在正式環境跑（2026-11-29）：next dev 在正式站資料夾裡開時，cwd/data 就是正式的 data/，會跟正式站一起寫 airport-delays.json
  if (process.env.NODE_ENV !== "production" || process.env.AIRPORT_DELAY_RECORDER === "0") return;
  const { startAirportDelayRecorder } = await import("@/features/airports/lib/airport-delay-recorder");
  startAirportDelayRecorder();
}

export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routeType?: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // 只記正式環境的錯（2026-11-29）：next dev 寫到一半的檔案會一直報「Could not parse module」，以前也記進正式站的 logs/errors.log，
  // 11-28 15:11 那封「同一種錯誤 1 小時 5 次」的告警就是開發中的 ScrollEnd.tsx，不是正式站出事
  if (process.env.NODE_ENV !== "production") return;
  const { formatServerError, recordServerError } = await import("@/features/ops/lib/server-errors");
  recordServerError(formatServerError(err, request, context));
}

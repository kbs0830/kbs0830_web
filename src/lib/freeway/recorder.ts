import "server-only";
import { getFreeway } from "./live";

// 沒人看頁面時的國道抓取（2026-12-07）：instrumentation.ts 在伺服器啟動時開，每 60 秒呼叫一次 getFreeway()。
// getFreeway 走 tdxCached（5 分鐘快取、globalThis 共用）：快取還新鮮就直接回、不打網路；過期才打 TDX 一次，抓成功由 live.ts 寫歷史檔。
// 所以不管這支跟頁面訪客怎麼搭配，TDX 用量都是 1 次／5 分鐘＝0.2 次／分鐘（不是 +0.2）。
// 檢查間隔取 60 秒而不是 5 分鐘：快取剛好過期前一刻觸發會多等一整輪，造成資料間隔 5～10 分鐘。
// TDX 掛掉時 live-cache 的 failRetryMs（30 秒）擋住，不會因為這個計時器多打。

let started = false;
export function startFreewayRecorder() {
  if (started) return;
  started = true;
  const tick = async () => {
    try {
      await getFreeway();
    } catch (e) {
      console.warn(`[freeway] 背景抓取失敗：${e instanceof Error ? e.message : e}`);
    }
  };
  setTimeout(() => void tick(), 90_000).unref(); // 啟動後 90 秒第一次（不跟預熱搶資源）
  setInterval(() => void tick(), 60_000).unref();
}

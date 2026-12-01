// 讓出主執行緒（2026-12-02，新技術第五輪 A2）：長任務中間呼叫，讓瀏覽器先處理按鍵／畫面再回來。
// scheduler.yield()（Chrome 129+、Firefox 142+）讓出後排在佇列「前面」，不會輸給別人新排的工作；
// 正式版 Safari 沒有 → 退回 setTimeout(0)（會排到佇列最後，但一樣能讓出）。
type SchedulerLike = { yield?: () => Promise<void> };

export function yieldToMain(): Promise<void> {
  const s = (globalThis as { scheduler?: SchedulerLike }).scheduler;
  if (typeof s?.yield === "function") return s.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

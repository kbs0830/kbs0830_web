// 等瀏覽器把「現在的畫面」畫出來之後才做 fn（2026-12-12，手機 INP）。
// INP 量的是「按下去 → 下一格畫出來」：重工作留在同一個 task 裡，整段都算進去；
// 先讓這一格畫出來（rAF 在這一格繪製前執行，裡面再排一個 setTimeout，就落在繪製之後的下一個 task），重工作就不在互動的關鍵路徑上。
// 回傳取消函式（effect 的 cleanup 直接回傳它）。背景分頁不會跑 rAF：回到前景才做，本來就看不到。
export function afterPaint(fn: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const raf = requestAnimationFrame(() => {
    timer = setTimeout(fn, 0);
  });
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  };
}

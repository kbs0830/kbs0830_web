// 從上一頁快取（bfcache）回來（2026-12-01，新技術第五輪 A1）：按上一頁／下一頁時，瀏覽器可能直接把整頁從記憶體拿回來，
// JS 狀態、計時器都是離開那一刻的樣子，React 不會重新掛載、effect 也不會再跑一次。要「回來就重抓」的地方掛這個。
// 判斷用 pageshow 的 persisted（一般載入是 false）。哪些頁會進 bfcache 見 scripts/lib/bfcache-pages.js。

/** 頁面從 bfcache 回來時呼叫 fn；回傳清理函式，給 useEffect 直接 return */
export function onBfcacheRestore(fn: () => void): () => void {
  const handler = (e: PageTransitionEvent) => {
    if (e.persisted) fn();
  };
  window.addEventListener("pageshow", handler);
  return () => window.removeEventListener("pageshow", handler);
}

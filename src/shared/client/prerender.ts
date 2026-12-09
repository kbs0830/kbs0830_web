// 預先渲染（Speculation Rules，TODO Q13，2026-11-29）：瀏覽器在背景把「下一頁」整個載入、執行 JS，使用者真的點了才切過去（activate）。
// 背景那一段「還沒有人在看」，所以造訪計數、「現在 N 人」這類只該在真的看到頁面時才做的事，要等 activate 之後。
// 沒在預先渲染（一般載入、不支援的瀏覽器）就馬上執行。回傳清理函式，給 useEffect 直接 return。

type PrerenderDoc = Document & { prerendering?: boolean };

export function whenActivated(fn: () => void | (() => void)): () => void {
  const doc = document as PrerenderDoc;
  if (!doc.prerendering) return fn() ?? (() => {});
  let cleanup: void | (() => void);
  const run = () => {
    cleanup = fn();
  };
  doc.addEventListener("prerenderingchange", run, { once: true });
  return () => {
    doc.removeEventListener("prerenderingchange", run);
    cleanup?.();
  };
}

// 「減少動態效果」在事件當下查一次（2026-12-09 從 14 處 `matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"` 合併）。
// 點按鈕才要決定捲動方式的地方用這兩支；畫面要跟著設定變（render 裡要用）的才用 hooks.ts 的 usePrefersReducedMotion()——
// 它會訂閱 change、多一次重畫，只在事件裡讀的值不需要。只能在瀏覽器呼叫（事件處理、effect 裡）。

/** 使用者有沒有開「減少動態效果」 */
export const prefersReducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** scrollIntoView／scrollTo 的 behavior：減少動態時直接跳，不然平滑捲動 */
export const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");

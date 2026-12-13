"use client";

import { useEffect, useState } from "react";
import { scrollBehavior } from "@/shared/client/motion";
import { answerBarState, type AnswerBarMode } from "@/shared/tool-kit/answer-in-view";

// 答案摘要列（2026-12-13，從租屋／買房的浮動合計條 FloatingTotal 泛化）：手機上改了輸入、結論卻在螢幕外時，底部浮一行結論。
// 使用者原話：「如果只修一件事，我會修『改了要看得到』」。兩種用法（answer-in-view.ts 的 answerBarState 有單元測試）：
//   - 不給 watchId（租屋、買房、留學生活費）：結論在輸入下方，結論還在畫面下面就浮，進畫面或捲過去就收
//   - 給 watchId（紅葉、櫻花、行動電源、海關、電器）：結論可能在輸入上方，「輸入區在畫面內、結論不在」才浮；
//     只讀頁尾 FAQ 時輸入區也不在畫面內，不浮。armed=false（還沒動過、預設答案就在第一屏）也不浮
// 桌機不浮（lg:hidden）。name 決定 class／data 屬性（`.${name}-bar`、`data-${name}-bar`、testid `${name}-bar-total`）；
// 全部共用 .total-bar／data-total-bar（globals.css 用它讓回頂端鈕讓位）。動畫只有 translate＋opacity、--ease-ma。
export default function AnswerBar({
  name,
  targetId,
  watchId,
  armed = true,
  label,
  value,
  sub,
  spoken,
  go,
  tone = "number",
  valueClass = "text-(--accent)",
}: {
  name: string;
  /** 結論（或明細）那個元素的 id；按鈕捲到這裡 */
  targetId: string;
  /** 輸入區的 id：給了就改成「輸入區在畫面內、結論不在」才浮 */
  watchId?: string;
  /** false＝先不浮（例：使用者還沒改過，預設答案已經在第一屏） */
  armed?: boolean;
  label: string;
  /** 大字結論（已格式化） */
  value: string;
  /** 大字旁邊的小字（可省略） */
  sub?: string;
  /** 給螢幕閱讀器唸的完整句子；延遲 1 秒更新，連續打字不會每個字唸一次 */
  spoken: string;
  go: string;
  /** number＝等寬大字（金額、Wh）；text＝一句話結論（可以帶、走綠線…） */
  tone?: "number" | "text";
  /** 結論顏色：✓ 用強調色、✕ 用 --warn、△ 用一般字色 */
  valueClass?: string;
}) {
  const [away, setAway] = useState(false);
  const mode: AnswerBarMode = watchId ? "away" : "below";
  useEffect(() => {
    // 每次都重新量位置，不靠 IntersectionObserver 的一次通知：
    // 載入時字型／串流外殼／hydration 會讓版面再長，第一次通知可能是版面還沒撐開的舊狀態（正式站 2026-12-13 實測：條停在 hide）。
    // 載入、捲動、縮放、版面尺寸變動、字型載完、回到分頁時都重算一次。
    let raf = 0;
    // 串流時可能同時有兩份同 id 的外殼，挑真的有畫出來的那一份
    const find = (id: string) => Array.from(document.querySelectorAll(`[id="${id}"]`)).find((n) => n.getClientRects().length > 0);
    const measure = () => {
      raf = 0;
      const el = find(targetId);
      if (!el) return setAway(false);
      const watch = watchId ? find(watchId) : undefined;
      setAway(answerBarState(mode, el.getBoundingClientRect(), watch?.getBoundingClientRect() ?? null, innerHeight));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    schedule();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("load", schedule);
    document.addEventListener("visibilitychange", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    void document.fonts?.ready.then(schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      removeEventListener("load", schedule);
      document.removeEventListener("visibilitychange", schedule);
      ro.disconnect();
    };
  }, [targetId, watchId, mode]);
  const [said, setSaid] = useState(spoken);
  useEffect(() => {
    const id = setTimeout(() => setSaid(spoken), 1000);
    return () => clearTimeout(id);
  }, [spoken]);
  const show = armed && away;
  const state = show ? "show" : "hide";
  const attrs = { "data-total-bar": state, [`data-${name}-bar`]: state };
  return (
    <div
      aria-hidden={!show}
      inert={!show}
      {...attrs}
      className={`total-bar ${name}-bar fixed inset-x-0 bottom-0 z-40 border-t border-(--border) bg-(--bg)/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-[translate,opacity] duration-300 ease-(--ease-ma) motion-reduce:transition-none lg:hidden ${
        show ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
      }`}
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-(--muted) font-mono">{label}</p>
          <p
            aria-hidden="true"
            data-testid={`${name}-bar-total`}
            className={tone === "number" ? `truncate text-2xl font-light font-mono ${valueClass}` : `line-clamp-2 text-base font-light leading-snug text-pretty ${valueClass}`}
          >
            {value}
            {sub && <span className="ml-2 text-xs text-(--muted)">{sub}</span>}
          </p>
          {/* 只在條浮出時唸：條收起來時結論本身就在畫面上，結論區自己的 aria-live 會唸，不重複 */}
          <span className="sr-only" role="status" aria-live="polite">
            {show ? said : ""}
          </span>
        </div>
        <button
          type="button"
          aria-controls={targetId}
          onClick={() => document.getElementById(targetId)?.scrollIntoView({ block: "start", behavior: scrollBehavior() })}
          className="min-h-11 shrink-0 rounded-sm border border-(--accent) px-4 text-sm font-light text-(--accent)"
        >
          {go}
        </button>
      </div>
    </div>
  );
}

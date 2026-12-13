// 「改了要看得到」的判斷（2026-12-13，工具頁四種重複毛病的模式 1）：AnswerBar 浮不浮、改輸入後要不要把結論捲回來。
// 只算數字，不碰 DOM，單元測試在 answer-in-view.test.ts。

type Box = { top: number; bottom: number };

/** 頂端固定導覽列大約佔的高度（NavBar py-4 + 44px 按鈕） */
export const TOP_INSET = 72;
/** 底部答案摘要列大約的高度：結論頂端要爬到條上方才算看得到 */
export const BAR_INSET = 64;
/** 結論開頭至少要露出這麼高才算「看得到」 */
const MIN_VISIBLE = 48;
/** 開頭被導覽列蓋住一點點還算（捲動停的位置不會剛好） */
const TOP_SLACK = 24;

/** 結論的「開頭」有沒有在畫面裡（扣掉頂端導覽列與底部摘要列）：結論句都在結論卡最上面，只看到卡片下半部（明細、清空鈕）不算 */
export function answerVisible(r: Box, vh: number): boolean {
  return r.top >= TOP_INSET - TOP_SLACK && r.top + Math.min(MIN_VISIBLE, r.bottom - r.top) <= vh - BAR_INSET;
}

export type AnswerBarMode = "below" | "away";

/**
 * 要不要浮出答案摘要列。
 * - below：結論在輸入下面（租屋、買房的明細）：結論頂端還在畫面下方就浮；捲過去了（在上面）不浮。跟 2026-12-12 的 FloatingTotal 一樣
 * - away：結論可能在輸入上面或下面：輸入區（watch）在畫面內、結論看不到才浮
 */
export function answerBarState(mode: AnswerBarMode, answer: Box, watch: Box | null, vh: number): boolean {
  if (mode === "below") return answer.top > vh - BAR_INSET;
  if (!watch || watch.top >= vh || watch.bottom <= TOP_INSET) return false;
  return !answerVisible(answer, vh);
}

/** 單一選擇（點日期、點電器）後，結論不在畫面內就捲過去；只捲到剛好看得到（nearest），減少動態時直接跳 */
export function revealAnswer(el: Element | null | undefined, behavior: ScrollBehavior): void {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top >= TOP_INSET && r.bottom <= innerHeight) return;
  el.scrollIntoView({ block: "nearest", behavior });
}

/** 細節很長、選項在它上方（新年時間軸點日期）：細節開頭不在畫面上就捲到「開頭在畫面約 1/3 高」，上面的選項還留一截看得到，可以接著點別天 */
export function peekOffset(top: number, vh: number): number {
  if (top >= TOP_INSET && top <= vh - 200) return 0;
  return Math.round(top - vh / 3);
}
export function peekAnswer(el: Element | null | undefined, behavior: ScrollBehavior): void {
  if (!el) return;
  const dy = peekOffset(el.getBoundingClientRect().top, innerHeight);
  if (dy) scrollBy({ top: dy, behavior });
}

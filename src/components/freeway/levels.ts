// 壅塞等級的顏色（2026-12-06，/tools/freeway）：只用中性色加 --accent 深淺，不用紅黃綠（CLAUDE.md：唯一強調色）。
// 等級 1 順暢＝跟底色差不多的淡灰；5 最塞＝純強調色。null＝這段沒有即時資料（畫成空心）。
// 顏色靠 color-mix 隨主題變數走，深色模式自動跟著換。
export const LEVEL_FILL: Record<number, string> = {
  1: "color-mix(in oklab, var(--muted) 18%, var(--surface))",
  2: "color-mix(in oklab, var(--accent) 22%, var(--surface))",
  3: "color-mix(in oklab, var(--accent) 45%, var(--surface))",
  4: "color-mix(in oklab, var(--accent) 72%, var(--surface))",
  5: "var(--accent)",
};

export const LEVEL_TEXT: Record<number, string> = { 1: "順暢", 2: "車多", 3: "車多緩慢", 4: "壅塞", 5: "嚴重壅塞" };

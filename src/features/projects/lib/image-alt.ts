import alts from "../data/image-alt.json";

// 作品大圖的替代文字（scripts/gen-alt.js 用視覺模型起稿，2026-11-29 逐張對照原圖改過：模型把流程圖說成「機器學習示意圖」、
// 把淺色首頁說成「黑底白字」，所以生成的字不能不看就用）。沒有的圖退回呼叫端給的預設
export function imageAlt(src: string | undefined, fallback: string): string {
  return (src && (alts as Record<string, string>)[src]) || fallback;
}

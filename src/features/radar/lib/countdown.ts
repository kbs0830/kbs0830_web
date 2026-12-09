import { durationText, durationTextEn } from "@/shared/format";

/** 倒數文字：一小時內寫「15 分 54 秒」（原本 15:54 會被看成時間），一小時以上用 durationText。en＝英文頁用 */
export function countdownText(diffSec: number, lang: "zh" | "en" = "zh"): string {
  const s = Math.max(0, Math.floor(diffSec));
  if (s >= 3600) return lang === "en" ? durationTextEn(s) : durationText(s);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return lang === "en" ? `${mm} min ${ss} sec` : `${mm} 分 ${ss} 秒`;
}

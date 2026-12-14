"use client";

import { useScrolledPast } from "@/shared/client/hooks";
import type { Locale } from "@/shared/i18n/config";

// 手機 Hero 的「往下滑」提示（2026-12-14，使用者：「這邊是手機版建議，有的時候根本不知道可以下滑」）。
// 原本是第一屏最底下一條 32px 細線＋光點：太淡、又貼著螢幕底邊（會被瀏覽器工具列擋到）。改成按鈕正下方、置中的小箭頭＋三個字。
//   - 動：只有慢慢上下浮 5px、週期 2.4 秒、--ease-ma（globals.css .hint-float）；prefers-reduced-motion 時不動
//   - 開始捲動（> 8px）就淡出；伺服器端當作沒捲動（先顯示），不會跳版——只改 opacity，位置不變
//   - 只在手機（sm 以下）；平板、桌機照舊用 HeroSection 裡那組 Scroll 細線
const LABEL: Record<Locale, string> = { "zh-Hant": "往下滑", en: "Scroll", ja: "スクロール" };

export default function HeroScrollHint({ locale }: { locale: Locale }) {
  const scrolled = useScrolledPast(8);
  return (
    <div
      aria-hidden
      data-scroll-hint
      className={`sm:hidden flex flex-col items-center gap-1 mt-5 text-(--muted) transition-opacity duration-500 ease-(--ease-ma) ${scrolled ? "opacity-0" : "opacity-100"}`}
    >
      <span className="hint-float flex flex-col items-center gap-1">
        <span className="text-[0.75rem] tracking-[0.3em] font-light">{LABEL[locale]}</span>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-(--accent)">
          <path d="M3 5.5 7 9.5 11 5.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}

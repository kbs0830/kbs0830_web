"use client";

import { useScrolledPast } from "@/lib/client/hooks";
import { useLocale } from "@/lib/client/use-locale";
import { ui } from "@/lib/i18n/ui";

// 右下角「↑ 回頂端」：捲超過一個螢幕才出現。首頁跟所有 PageShell 子頁面都有；減少動態開著時不用平滑捲動。
// 2026-11-24 加過一顆手機的「↓ 到頁尾」（去頁尾的頁面索引），同一天頁面索引收進右上角選單後就拿掉了
// ——手機上要找其他頁面開選單就好，不必捲到底，右下角也少一顆按鈕擋內容
// 2026-11-27（TODO Q9）：支援 animation-timeline: scroll() 的瀏覽器改純 CSS（globals.css 的 .back-to-top-fade：捲過一個螢幕時淡入），
// 不用 JS 逐次判斷捲動位置；不支援的瀏覽器照舊用 useScrolledPast（2026-11-29 從這裡自己抄的一份 scroll／resize 監聽改用共用 hook）

/** 門檻是「一個螢幕高」，視窗大小變了會跟著重算（useScrolledPast 也聽 resize）；放 module 層級，每次 render 都是同一個函式 */
const oneScreen = () => window.innerHeight;

const behavior = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

// 44×44（2026-12-03 全站 UI/UX 健檢包 A，原本 40×40）
const btn =
  "fixed right-6 z-40 w-11 h-11 flex items-center justify-center border border-(--border) bg-(--bg) text-(--muted) hover:border-(--accent) hover:text-(--accent) rounded-sm transition-[opacity,translate,visibility,color,border-color] duration-250";
const shown = (on: boolean) => (on ? "opacity-100 translate-y-0" : "invisible opacity-0 translate-y-2");

export default function BackToTop() {
  const visible = useScrolledPast(oneScreen);
  const t = ui(useLocale());

  return (
    <>
      <button
        type="button"
        id="back-to-top"
        onClick={() => window.scrollTo({ top: 0, behavior: behavior() })}
        className={`${btn} bottom-8 back-to-top-fade ${shown(visible)}`}
        aria-label={t.backToTop}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M18 15l-6-6-6 6" />
        </svg>
      </button>
    </>
  );
}

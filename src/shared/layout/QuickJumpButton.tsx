"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { SearchIcon } from "@/shared/ui/icons";
import { OPEN_QUICK_JUMP, QUICK_JUMP_ID } from "@/shared/registry/site-map";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

const noop = () => () => {};

/** Mac／iPad 顯示 ⌘K，其他顯示 Ctrl K；server 端先當成 Ctrl */
function useIsApple() {
  return useSyncExternalStore(noop, () => /Mac|iPhone|iPad/.test(navigator.userAgent), () => false);
}

// 打開快速跳轉（QuickJump，掛在 layout）。icon：NavBar 用的純圖示；不然是「搜尋 Ctrl K」小字（PageShell 頂端）
//
// 2026-12-01（新技術第五輪 B1）：用 HTML 宣告 command="show-modal" commandfor="quick-jump"，瀏覽器自己打開 <dialog>，
// 不用等 JS 載完——A21s 這種慢手機上一進頁面就按也打得開（水合後 <Modal> 會把狀態跟上）。
// 支援度：Chrome 135、Firefox 144、Safari／iOS Safari 26.2（MDN browser-compat-data）。
// 不支援的瀏覽器會忽略這兩個屬性，onClick 照舊送 OPEN_QUICK_JUMP 事件；支援的話 onClick 什麼都不做，免得打開兩次
const declarative = () => "command" in HTMLButtonElement.prototype;

export default function QuickJumpButton({ icon = false, className = "" }: { icon?: boolean; className?: string }) {
  const apple = useIsApple();
  const t = ui(useLocale());
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    // 按下的回饋撐到對話框打開（paintFirst 晚一格才 showModal）；保險：最久 600ms 自己清掉
    const button = e.currentTarget;
    const dialog = document.getElementById(QUICK_JUMP_ID);
    button.dataset.pressed = "";
    const clear = () => {
      delete button.dataset.pressed;
      dialog?.removeEventListener("toggle", clear);
    };
    dialog?.addEventListener("toggle", clear, { once: true });
    setTimeout(clear, 600);
    if (!declarative()) window.dispatchEvent(new Event(OPEN_QUICK_JUMP));
  };

  if (icon) {
    return (
      <button type="button" command="show-modal" commandfor={QUICK_JUMP_ID} data-quick-jump="" onClick={open} className={className} aria-label={t.searchLabel} title={apple ? "⌘K" : "Ctrl K"}>
        <SearchIcon />
      </button>
    );
  }
  return (
    <button
      type="button"
      command="show-modal"
      commandfor={QUICK_JUMP_ID}
      data-quick-jump=""
      onClick={open}
      title={t.searchTitle}
      className={`inline-flex items-center gap-2 text-xs tracking-[0.2em] text-(--muted) hover:text-(--accent) transition-colors font-mono ${className}`}
    >
      <SearchIcon size={12} />
      <span>{t.search}</span>
      <kbd className="hidden pointer-fine:inline tracking-normal text-[10px] px-1 border border-(--border) rounded-sm">
        {apple ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

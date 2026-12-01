"use client";

import { useSyncExternalStore } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { OPEN_QUICK_JUMP } from "@/lib/site/site-map";
import { useLocale } from "@/lib/client/use-locale";
import { ui } from "@/lib/i18n/ui";

const noop = () => () => {};

/** Mac／iPad 顯示 ⌘K，其他顯示 Ctrl K；server 端先當成 Ctrl */
function useIsApple() {
  return useSyncExternalStore(noop, () => /Mac|iPhone|iPad/.test(navigator.userAgent), () => false);
}

// 打開快速跳轉（QuickJump，掛在 layout）。icon：NavBar 用的純圖示；不然是「搜尋 Ctrl K」小字（PageShell 頂端）
export default function QuickJumpButton({ icon = false, className = "" }: { icon?: boolean; className?: string }) {
  const apple = useIsApple();
  const t = ui(useLocale());
  const open = () => window.dispatchEvent(new Event(OPEN_QUICK_JUMP));

  if (icon) {
    return (
      <button type="button" onClick={open} className={className} aria-label={t.searchLabel} title={apple ? "⌘K" : "Ctrl K"}>
        <SearchIcon />
      </button>
    );
  }
  return (
    <button
      type="button"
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

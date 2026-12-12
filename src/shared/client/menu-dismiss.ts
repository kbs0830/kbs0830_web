"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";
import { afterPaint } from "@/shared/client/after-paint";

// 手機選單打開時的共同行為（首頁 NavBar 抽屜、子頁面 PageMenu）：
// 焦點移到選單第一個連結；Esc 收起（焦點回選單按鈕）、點選單外面收起、捲動超過 40px 收起
// 2026-12-01（新技術第四輪 B1）：支援 CloseWatcher 的瀏覽器（Chrome 126+）改用它收「關閉要求」——
// 桌機的 Esc、Android 的返回鍵／返回手勢都算。以前選單開著按返回，是直接回上一頁（選單不是 <dialog>，瀏覽器不知道它算「可關閉的東西」）。
// 不支援的瀏覽器照舊聽 keydown 的 Escape。選單用別的方式收起（點外面、捲動、點連結）時 destroy()，不會留著吃掉下一次返回
type CloseWatcherLike = { onclose: (() => void) | null; destroy(): void };
const closeWatcher = (): CloseWatcherLike | null => {
  const Ctor = (globalThis as { CloseWatcher?: new () => CloseWatcherLike }).CloseWatcher;
  return Ctor ? new Ctor() : null;
};

export function useMenuDismiss(
  open: boolean,
  onClose: () => void,
  { container, button, panel }: { container: RefObject<HTMLElement | null>; button: RefObject<HTMLElement | null>; panel: RefObject<HTMLElement | null> },
) {
  // useEffectEvent（React 19.2，2026-11-30）：監聽器裡永遠呼叫最新的 onClose，但 onClose 不算 effect 的依賴。
  // 以前 close 放在依賴裡，呼叫端得自己包 useCallback；哪天沒包好、選單開著時重新 render，
  // effect 就會整組重跑：焦點被拉回第一個連結、捲動起點歸零
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    // 焦點等選單畫出來之後才移（2026-12-12，手機 INP）：focus() 會當場強制重算樣式＋版面（剛解除 inert 的整份目錄），
    // 寫在這裡是算進「按下選單鈕」那一格的（正式站 390px、CPU ×4 量到 26～48ms）。晚一格移焦點，鍵盤使用者感覺不出來
    const cancelFocus = afterPaint(() => panel.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true }));
    const startY = window.scrollY;
    const dismiss = () => {
      close();
      button.current?.focus();
    };
    const watcher = closeWatcher();
    if (watcher) watcher.onclose = dismiss;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !watcher) dismiss();
    };
    const onPointer = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) close();
    };
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 40) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelFocus();
      watcher?.destroy();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open, container, button, panel]);
}

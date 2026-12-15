"use client";

import { useSyncExternalStore } from "react";

// 3D 場景要用的色票：直接讀 globals.css 的 CSS 變數（深淺色模式切換時 data-theme 會變，跟著重讀）。
// 唯一強調色 --accent 給飛機；其餘只用 --text／--muted／--border／--bg。
export type ThemeColors = { bg: string; text: string; muted: string; border: string; accent: string; dark: boolean };
const FALLBACK = "#fafaf8|#1a1a1a|#6b6b6b|#e0ddd8|#2d5a8e|0";

function read(): string {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => s.getPropertyValue(n).trim() || d;
  const dark = document.documentElement.dataset.theme === "dark" ? "1" : "0";
  return [v("--bg", "#fafaf8"), v("--text", "#1a1a1a"), v("--muted", "#6b6b6b"), v("--border", "#e0ddd8"), v("--accent", "#2d5a8e"), dark].join("|");
}

export function useThemeColors(): ThemeColors {
  const raw = useSyncExternalStore(
    (onChange) => {
      const mo = new MutationObserver(onChange);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => mo.disconnect();
    },
    read,
    () => FALLBACK,
  );
  const [bg, text, muted, border, accent, dark] = raw.split("|");
  return { bg, text, muted, border, accent, dark: dark === "1" };
}

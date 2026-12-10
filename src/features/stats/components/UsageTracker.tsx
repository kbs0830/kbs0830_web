"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isAdminPath } from "@/shared/client/admin-path";
import { isNotMe } from "@/features/stats/lib/not-me";
import { whenActivated } from "@/shared/client/prerender";

// 匿名使用數據（捲動深度、互動次數、程式錯誤、停留時間、交通頁起訖站）的載入器，由 VisitBeacon 一起掛上（不動 layout）。
// 追蹤程式本體（features/stats/lib/usage-tracker.ts，gzip 約 1.5KB）等瀏覽器閒下來才動態載入：第一屏、LCP、INP 都不會被它擋到。
// 沒有 cookie、沒有 localStorage；站長標了「不計入」（kbs-not-me）的瀏覽器完全不載入。做法與公開說明見 /privacy「使用數據」。
// 追蹤程式載入過沒：站長不計入、後台這些「不收」的情況，沒載入過就不用為了說「不收」去下載它
let loaded = false;
const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));

export default function UsageTracker() {
  const pathname = usePathname();
  useEffect(
    () =>
      whenActivated(() => {
        const skip = isAdminPath(pathname) || pathname.startsWith("/radar/live") || isNotMe();
        const h = idle(() => {
          if (skip && !loaded) return;
          void (async () => {
            try {
              const m = await import("@/features/stats/lib/usage-tracker");
              loaded = true;
              if (skip) m.leave();
              else m.pageview(pathname);
            } catch {}
          })();
        });
        return () => ("cancelIdleCallback" in window ? cancelIdleCallback(h as number) : clearTimeout(h as ReturnType<typeof setTimeout>));
      }),
    [pathname],
  );
  return null;
}

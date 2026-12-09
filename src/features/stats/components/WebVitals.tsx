"use client";

import { useEffect } from "react";
import { useReportWebVitals } from "next/web-vitals";
import { isAdminPath } from "@/shared/client/admin-path";
import { vitalsPage } from "@/features/stats/lib/vitals-page";
import { targetOf } from "@/features/stats/lib/vitals-target";
import { NAV_METRICS, vitalsNav } from "@/features/stats/lib/vitals-nav";

// 把真實訪客的 Core Web Vitals 回報給 /api/web-vitals（只送指標、數值、路徑）。
// sendBeacon 在關分頁時也送得出去，LCP／CLS／INP 很多是離開頁面那一刻才定案。
// 函式放在元件外面：useReportWebVitals 要求 callback 參考不變，不然會重複回報。
// 作品／文章頁統一記成 /projects/slug、/blog/slug，同一類頁面的樣本才會合在一起算。
// 2026-11-27（TODO R2）：①404 頁一律記成 /404（not-found 頁有 data-not-found 標記；原本訪客打錯網址停在 404 頁，
// 會用原始網址回報，/stats 的頁面清單越長越亂）②多帶 device（手機／桌機，跟 CSS 同一個斷點 768px），手機的 LCP 才分得出來
// 2026-11-30（新技術第三輪）：CLS／INP／LCP 多帶「是哪個元素造成的」（features/stats/lib/vitals-target.ts 從 metric.entries 組 CSS 選擇器，沒有文字內容）。
// 不用 next.config 的 webVitalsAttribution：實測 App Router 的 useReportWebVitals 直接 import 不含歸因的 web-vitals，那個設定只對 Pages Router 有效
// 2026-12-01（新技術第五輪 A3）：分開「第一次載入」「站內換頁」「從上一頁快取回來」。
// Next 16.4 內建的是 web-vitals v6，useReportWebVitals 本來就帶 reportSoftNavs: true（next/dist/client/web-vitals.js）：
// Chrome 151 起有 Soft Navigations API，用 <Link> 換頁之後也會再送一輪 FCP／LCP／CLS／INP；按上一頁從 bfcache 回來也會送一輪。
// 每筆 metric 有 navigationType（"soft-navigation"／"back-forward-cache"／"navigate"／"reload"／"back-forward"／"prerender"／"restore"）
// 跟 navigationURL（那次導覽的網址）。以前這裡沒看這兩個欄位：①換頁之後的數字全混進第一次載入的樣本（FCP 實測 188ms 這種）
// ②頁面用「送出那一刻」的 location——首頁的 LCP／CLS／INP 在換頁時才定案，結果記成換過去的那頁。
// 現在頁面一律用 navigationURL，nav 帶 "soft"／"bfcache"，伺服器分開存（features/stats/lib/web-vitals.ts 的 vitalsKey）。
// 不支援 Soft Navigations 的瀏覽器（Safari、Firefox）本來就不會有 soft-navigation 這種 metric，不用另外判斷
type Metric = { name: string; value: number; entries: PerformanceEntry[]; navigationType?: string; navigationURL?: string };

// 第一次載入的那頁是不是 404（not-found 頁有 data-not-found 標記）：掛載時記下來，換頁之後 DOM 已經是別頁了
let landingNotFound: boolean | null = null;

function report({ name, value, entries, navigationType, navigationURL }: Metric) {
  const nav = vitalsNav(navigationType);
  if (nav && !NAV_METRICS.has(name)) return; // bfcache 回來時 web-vitals 會送 TTFB 0，沒意義、API 也不收
  let path = location.pathname;
  try {
    if (navigationURL) path = new URL(navigationURL, location.href).pathname;
  } catch {}
  if (isAdminPath(path)) return; // 後台不送：伺服器本來就丟掉（回 204），不用多 3 個請求（shared/client/admin-path.ts）
  landingNotFound ??= document.querySelector("[data-not-found]") !== null;
  const page = nav === undefined && landingNotFound ? "/404" : vitalsPage(path);
  const device = matchMedia("(width < 768px)").matches ? "mobile" : "desktop";
  // 是哪個元素造成的：只算第一次載入的（站內換頁的 LCP 是 interaction-contentful-paint，格式不一樣）
  const target = nav === undefined ? targetOf(name, entries) : null;
  navigator.sendBeacon("/api/web-vitals", JSON.stringify({ name, value, page, device, ...(nav && { nav }), ...(target && { target }) }));
}

export default function WebVitals() {
  useEffect(() => {
    landingNotFound ??= document.querySelector("[data-not-found]") !== null;
  }, []);
  useReportWebVitals(report);
  return null;
}

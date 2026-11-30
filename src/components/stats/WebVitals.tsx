"use client";

import { useReportWebVitals } from "next/web-vitals";
import { vitalsPage } from "@/lib/stats/vitals-page";
import { targetOf } from "@/lib/stats/vitals-target";

// 把真實訪客的 Core Web Vitals 回報給 /api/web-vitals（只送指標、數值、路徑）。
// sendBeacon 在關分頁時也送得出去，LCP／CLS／INP 很多是離開頁面那一刻才定案。
// 函式放在元件外面：useReportWebVitals 要求 callback 參考不變，不然會重複回報。
// 作品／文章頁統一記成 /projects/slug、/blog/slug，同一類頁面的樣本才會合在一起算。
// 2026-11-27（TODO R2）：①404 頁一律記成 /404（not-found 頁有 data-not-found 標記；原本訪客打錯網址停在 404 頁，
// 會用原始網址回報，/stats 的頁面清單越長越亂）②多帶 device（手機／桌機，跟 CSS 同一個斷點 768px），手機的 LCP 才分得出來
// 2026-11-30（新技術第三輪）：CLS／INP／LCP 多帶「是哪個元素造成的」（lib/stats/vitals-target.ts 從 metric.entries 組 CSS 選擇器，沒有文字內容）。
// 不用 next.config 的 webVitalsAttribution：實測 App Router 的 useReportWebVitals 直接 import 不含歸因的 web-vitals，那個設定只對 Pages Router 有效
function report({ name, value, entries }: { name: string; value: number; entries: PerformanceEntry[] }) {
  const notFound = document.querySelector("[data-not-found]") !== null;
  const page = notFound ? "/404" : vitalsPage(location.pathname);
  const device = matchMedia("(width < 768px)").matches ? "mobile" : "desktop";
  const target = targetOf(name, entries);
  navigator.sendBeacon("/api/web-vitals", JSON.stringify({ name, value, page, device, ...(target && { target }) }));
}

export default function WebVitals() {
  useReportWebVitals(report);
  return null;
}

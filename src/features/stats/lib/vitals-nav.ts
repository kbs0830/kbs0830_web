// Web Vitals 的一筆數字是哪一種導覽量到的（2026-12-01，新技術第五輪 A3；前端 WebVitals.tsx 用、API 也用同一份驗）。
// web-vitals v6（Next 16.4 內建）的 metric.navigationType：
//   soft-navigation    站內換頁（<Link>），Chrome 151 起的 Soft Navigations API；數字從那次點擊起算
//   back-forward-cache 按上一頁／下一頁從 bfcache 整頁拿回來（沒有重新載入，FCP／LCP 只是下一次繪製，幾十毫秒）
//   其他（navigate、reload、back-forward、prerender、restore）＝真的載入了一次文件 → 第一次載入
export type VitalsNav = "soft" | "bfcache";

export function vitalsNav(navigationType: string | undefined): VitalsNav | undefined {
  if (navigationType === "soft-navigation") return "soft";
  if (navigationType === "back-forward-cache") return "bfcache";
  return undefined;
}

export const isVitalsNav = (v: unknown): v is VitalsNav => v === "soft" || v === "bfcache";

/** 站內換頁／bfcache 收哪些指標（API 跟前端同一份）：TTFB 對這兩種導覽沒意義（web-vitals 在 bfcache 回來時送 0），前端不送、API 回 400 */
export const NAV_METRICS: ReadonlySet<string> = new Set(["LCP", "INP", "CLS", "FCP"]);

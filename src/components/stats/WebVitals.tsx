"use client";

import { useReportWebVitals } from "next/web-vitals";
import { vitalsPage } from "@/lib/stats/vitals-page";

// 把真實訪客的 Core Web Vitals 回報給 /api/web-vitals（只送指標、數值、路徑）。
// sendBeacon 在關分頁時也送得出去，LCP／CLS／INP 很多是離開頁面那一刻才定案。
// 函式放在元件外面：useReportWebVitals 要求 callback 參考不變，不然會重複回報。
// 作品／文章頁統一記成 /projects/slug、/blog/slug，同一類頁面的樣本才會合在一起算。
// 2026-11-27（TODO R2）：①404 頁一律記成 /404（not-found 頁有 data-not-found 標記；原本訪客打錯網址停在 404 頁，
// 會用原始網址回報，/stats 的頁面清單越長越亂）②多帶 device（手機／桌機，跟 CSS 同一個斷點 768px），手機的 LCP 才分得出來
// 2026-11-30（新技術第三輪）：CLS／INP／LCP 多帶「是哪個元素造成的」（CSS 選擇器：標籤＋id／前兩個 class，沒有文字內容），站長報表才知道要修哪裡。
// 不用 next.config 的 webVitalsAttribution：實測 App Router 的 useReportWebVitals 直接 import 不含歸因的 web-vitals，那個設定只對 Pages Router 有效。
// metric.entries 本來就是瀏覽器的原始紀錄：LCP 的 element、INP 的 target、CLS 的 sources[].node，自己組選擇器就好（不用多載 6.7 KB 的歸因版）
type ShiftSource = { node?: Node | null };
type LayoutShift = PerformanceEntry & { value: number; sources?: ShiftSource[] };

// id／class 只留英數字、_、-、括號（Tailwind 的 border-(--border) 這種）：sm:、w-1/2、mt-0.5 這類有 : / . 的跳過。
// API 那邊只收同一套格式（不能有空白、: 或 /），選擇器會進站長報表跟報表信，不讓人塞網址或句子進去
const SAFE_NAME = /^[\w()-]+$/;
function selectorOf(node: Node | null | undefined): string | undefined {
  let el = node instanceof Element ? node : node?.parentElement;
  const parts: string[] = [];
  while (el && el.nodeName !== "HTML" && el.nodeName !== "BODY" && parts.length < 5) {
    const tag = el.nodeName.toLowerCase();
    if (el.id && SAFE_NAME.test(el.id)) {
      parts.unshift(`${tag}#${el.id}`);
      break;
    }
    const cls = [...el.classList].filter((c) => SAFE_NAME.test(c)).slice(0, 2).join(".");
    parts.unshift(cls ? `${tag}.${cls}` : tag);
    el = el.parentElement;
  }
  return parts.length ? parts.join(">").slice(0, 200) : undefined;
}

function targetOf(name: string, entries: PerformanceEntry[]): string | undefined {
  if (name === "LCP") return selectorOf((entries.at(-1) as LargestContentfulPaint | undefined)?.element);
  if (name === "INP") return selectorOf((entries[0] as PerformanceEventTiming | undefined)?.target);
  if (name === "CLS") {
    // 這一段位移裡最大的那次，取第一個還在 DOM 上的元素（web-vitals 歸因版的 largestShiftTarget 也是這樣挑）
    const biggest = (entries as LayoutShift[]).reduce<LayoutShift | undefined>((a, e) => (!a || e.value > a.value ? e : a), undefined);
    const source = biggest?.sources?.find((s) => s.node?.nodeType === Node.ELEMENT_NODE) ?? biggest?.sources?.[0];
    return selectorOf(source?.node);
  }
  return undefined;
}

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

import "server-only";
import { cacheLife } from "next/cache";
import { TOOL_PAGES } from "@/lib/site/site-map";
import { readDetail, taipeiTime, type DayDetail } from "@/lib/stats/visit-detail";

// /tools 總覽「最常用排前面」用的瀏覽數（2026-12-01 改版）。
// 資料跟 /stats 同一份：data/visits-detail.json 的 daily[台灣日期].pages（VisitBeacon 送來的真人瀏覽，只有路徑→次數），留 120 天。
// 子頁算進主工具（/tools/airport-distance/tpe-fuk 算機場距離、/tools/fukuoka-weather/7 算福岡穿搭），
// 併掉的舊網址算進新的那個（轉址前就記過的瀏覽）。

/** 已經併進別的工具的舊網址（next.config.ts／route.ts 轉址） */
const MERGED: Record<string, string> = {
  "/tools/user-agent": "/tools/ai-crawlers",
  "/tools/kanji-n5": "/tools/kanji-jp",
  "/tools/flight-time": "/tools/airport-distance",
};

/** 一個路徑算哪個工具；不是工具頁回 null */
export function toolOf(path: string, hrefs: readonly string[]): string | null {
  const root = path.split("/").slice(0, 3).join("/"); // "/tools/xxx"
  const href = MERGED[root] ?? root;
  return hrefs.includes(href) ? href : null;
}

/** 最近 days 天（台灣日期，含今天）每個工具的瀏覽數。daily 沒有的日子算 0 */
export function countToolViews(daily: Record<string, Pick<DayDetail, "pages">>, hrefs: readonly string[], now: Date, days = 30): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const day = daily[taipeiTime(new Date(now.getTime() - i * 864e5)).date];
    for (const [path, n] of Object.entries(day?.pages ?? {})) {
      const href = toolOf(path, hrefs);
      if (href && Number.isFinite(n)) out[href] = (out[href] ?? 0) + n;
    }
  }
  return out;
}

/**
 * 近 30 天各工具瀏覽數。"use cache" 一小時重算一次：頁面還是靜態外殼（○／◐），不用每次請求讀檔。
 * build 時讀不到資料檔就是 {}（總覽退回手動順序），上線後一小時內就會換成真的數字。
 */
export async function loadToolViews(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  const detail = readDetail();
  return countToolViews(detail?.daily ?? {}, TOOL_PAGES.map((p) => p.href), new Date());
}

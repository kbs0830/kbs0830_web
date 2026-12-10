import "server-only";
import { TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { readDetail, taipeiTime, type DayDetail } from "@/features/stats/lib/visit-detail";

// /tools 總覽「最常用排前面」用的瀏覽數（2026-12-01 改版）。
// 資料跟 /stats 同一份：data/visits-detail.json 的 daily[台灣日期].pages（VisitBeacon 送來的真人瀏覽，只有路徑→次數），留 120 天。
// 子頁算進主工具（/tools/airport-distance/tpe-fuk 算機場距離、/tools/fukuoka-weather/7 算日本天氣穿搭），
// 併掉的舊網址算進新的那個（轉址前就記過的瀏覽）。

/** 已經併進別的工具的舊網址（next.config.ts／route.ts 轉址）；日本城市天氣頁網址照舊在，但瀏覽數算進總覽那一項（2026-12-02） */
const MERGED: Record<string, string> = {
  "/tools/tailwind-v4-vars": "/tools/csp",
  "/tools/ps1-encoding": "/tools/csp",
  "/tools/task-xml": "/tools/csp",
  "/tools/tunnel-config": "/tools/csp",
  "/tools/cron": "/tools/timestamp",
  "/tools/encode": "/tools/timestamp",
  "/tools/squawk": "/tools/metar",
  "/tools/yen-card": "/tools/jpy",
  "/tools/tax-free": "/tools/japan-tax",
  "/tools/era": "/tools/area",
  "/tools/romaji": "/tools/kanji-jp",
  ...Object.fromEntries(JP_WEATHER_CITIES.map((c) => [`/tools/${c.slug}`, "/tools/japan-weather"])),
  "/tools/user-agent": "/tools/ai-crawlers",
  "/tools/kanji-n5": "/tools/kanji-jp",
  "/tools/flight-time": "/tools/airport-distance",
  // 2026-12-10 小工具整理：轉址前記過的瀏覽算進新頁
  "/tools/power-cost": "/tools/vram",
  "/tools/fukuoka-day-trips": "/tools/japan-intercity",
};

// 2026-12-03 包 B：三個總覽入口拆掉，成員頁回到 /tools 各自一項，瀏覽數算自己（不再併進總覽）；2026-12-10 三個主題頁網址也轉走了，舊瀏覽數不算任何工具。
// 清單合併的子頁（TOOL_CHILD_PAGES）瀏覽數仍算自己，/tools 排序時由 rankOverview 加進主卡。
// 直飛總表（/tools/direct-flights-japan/xxx）不是 TOOL_PAGES 的一項，不算。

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
 * 近 30 天各工具瀏覽數，build 時（prerender）讀一次，頁面是純靜態（○）。
 *
 * 2026-12-02 拿掉原本的 "use cache"＋cacheLife("hours")：工具子頁（返回連結連到 /tools）同一個分頁第二次載入時，
 * router 會重發 /tools 的 prefetch（_tree、__PAGE__ 各一次），用 "use cache" 時這兩個重發的回應收到標頭後就一直不結束，
 * Playwright 的 networkidle 等不到（election-map、kaohsiung-accidents 的手機測試逾時，總機二分法抓到）。
 * 改成 build 時讀檔後同樣情境 1.6 秒就 idle。為什麼 "use cache" 的回應不結束沒查到底（兩種版本都帶 x-nextjs-postponed: 2，不是那個）。
 * deploy.ps1 build 時 DATA_DIR 指向正式站 data/，所以每次部署就用當下的真實數字重排；部署一天好幾次，夠新。
 * 「最近 30 天」以資料裡最新的那一天往回算：prerender 不能讀現在時間（new Date() 會被 Cache Components 擋）。
 * 讀不到資料檔（測試站的暫存 data）就是 {}，總覽退回手動順序。
 */
export function readToolViews(): Record<string, number> {
  const daily = readDetail()?.daily ?? {};
  const latest = Object.keys(daily).toSorted().at(-1);
  if (!latest) return {};
  return countToolViews(daily, TOOL_PAGES.map((p) => p.href), new Date(`${latest}T12:00:00+08:00`));
}

/**
 * 總覽算「新」用的「今天」（台灣日期）。prerender 不能讀現在時間，所以跟上面一樣用資料裡最新的那一天（正式站每次部署＝當天）；
 * 讀不到資料（測試站）就用最新上線工具的那天。
 */
export function toolsToday(): string {
  const latest = Object.keys(readDetail()?.daily ?? {}).toSorted().at(-1);
  const newest = Object.values(TOOL_DETAILS).map((d) => d.added).toSorted().at(-1) ?? "1970-01-01";
  return latest && latest > newest ? latest : newest;
}


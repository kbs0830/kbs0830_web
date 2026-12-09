// 匿名使用數據（2026-12-04）：前端（features/stats/lib/usage-tracker.ts）跟伺服器（api/events、features/stats/lib/usage-events.ts）共用的常數。
// 不能 import 任何東西、也不能有 server-only：前端打包要用，要保持很小。
//
// 每一筆事件是一個陣列，第一格是型別代號（比物件省位元組，sendBeacon 一次最多 20 筆）：
//   ["s", 路徑, 25|50|75|100]              捲到幾 %（每次瀏覽每個門檻一次）
//   ["c", 路徑, 名稱]                       有 data-track="名稱" 的元素被點
//   ["x", 路徑, 訊息, 檔名:行號, 瀏覽器]    瀏覽器端程式錯誤（瀏覽器：c／s／f／o）
//   ["d", 路徑, 0～4]                       這頁看得見的時間落在哪一區間（只送區間）
//   ["r", 路徑, 起站, 訖站]                 交通頁選的起訖站組合（站名來自選單，不是打字）

export const SCROLL_STEPS = [25, 50, 75, 100] as const;
/** 停留時間區間的上界（秒）：<10s／10–30s／30s–2m／2–10m／>10m */
export const DWELL_EDGES = [10, 30, 120, 600] as const;
export const DWELL_LABELS = ["<10 秒", "10–30 秒", "30 秒–2 分", "2–10 分", ">10 分"] as const;
export const BROWSERS = ["c", "s", "f", "o"] as const;
export const BROWSER_LABEL: Record<string, string> = { c: "Chrome", s: "Safari", f: "Firefox", o: "其他" };

/** 資料保留天數（公開說明 /privacy 寫 90 天） */
export const KEEP_DAYS = 90;
export const MAX_BATCH = 20;
export const MAX_ERRORS_PER_TAB = 5;
export const MSG_MAX = 120;

/** 看得見的毫秒數 → 區間索引 0～4 */
export function dwellBucket(visibleMs: number): number {
  const s = visibleMs / 1000;
  const i = DWELL_EDGES.findIndex((edge) => s < edge);
  return i === -1 ? DWELL_EDGES.length : i;
}

/**
 * 頁面路徑 → 統計用的 key。只留字母數字連字號，其他一律收成 slug，避免亂打的網址把檔案灌爆：
 * 中文頁最多兩層、英文頁（/en/…）最多三層，超過的部分收成 "slug"（例 /tools/airport-distance/tpe-nrt → /tools/airport-distance/slug）。
 * 找不到的頁面由呼叫端直接傳 "/404"。
 */
export function usagePath(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  const depth = parts[0] === "en" ? 3 : 2;
  const out = parts.slice(0, depth).map((p) => (/^[a-z0-9-]{1,60}$/.test(p) ? p : "slug"));
  if (parts.length > depth) out.push("slug");
  return `/${out.join("/")}`;
}

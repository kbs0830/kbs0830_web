import "server-only";
import { dataFile, readJsonFile } from "@/lib/data-file";
import { twDate } from "../../../scripts/lib/tw-time.js";
import { readDetail } from "@/lib/stats/visit-detail";

// YouTube 頻道數據（2026-11-29）：scripts/lib/youtube.js 每小時抓一次寫 data/youtube.json，站長後台 /admin/youtube 讀來顯示。
// 沒設 YOUTUBE_API_KEY／還沒抓過 → 沒有快取檔，readYoutube 回 null。

export type YtVideo = { id: string; title: string; publishedAt: string; durationSec: number; views: number; likes: number; comments: number };
/** YouTube Analytics（要站長授權，scripts/youtube-auth.js）：近 28 天（到前天為止） */
export type YtAnalytics = {
  fetchedAt: string;
  range: { start: string; end: string };
  totals: { views: number; minutes: number; avgViewSec: number; avgViewPct: number; subsGained: number; subsLost: number; likes: number; comments: number; shares: number };
  daily: { date: string; views: number; minutes: number; subs: number }[];
  sources: { type: string; views: number; minutes: number }[];
  videos: { id: string; views: number; minutes: number; avgViewSec: number; avgViewPct: number }[];
  impressions: { count: number; ctr: number | null } | null;
};
export type YtCache = {
  fetchedAt: string;
  channel: { title: string; handle: string; subs: number | null; views: number; videos: number };
  videos: YtVideo[];
  history: Record<string, { subs: number | null; views: number; byVideo: Record<string, number> }>;
  hourly: { t: number; views: number; subs: number | null }[];
  lastError?: { at: string; message: string };
  analytics?: YtAnalytics;
  analyticsError?: { at: string; message: string };
};

export function readYoutube(): YtCache | null {
  const c = readJsonFile<YtCache>(dataFile("YOUTUBE_CACHE_FILE", "youtube.json"));
  return c?.channel && Array.isArray(c.videos) ? c : null;
}

/** 這個來源網域是不是 YouTube（網頁、手機版、Android App、短網址） */
export const isYoutubeReferrer = (host: string) => /(^|\.)youtube\.com$|(^|\.)youtu\.be$|com\.google\.android\.youtube/.test(host);

/** 每一天「從 YouTube 來的工作階段數」：[台灣日期, 次數]，沒有資料的日子補 0。用 daily 分類（2026-11-25 起才有） */
export function youtubeReferralsByDay(
  daily: Record<string, { referrers?: Record<string, number> }> | undefined,
  days: number,
  now = new Date(),
): [string, number][] {
  return Array.from({ length: days }, (_, i) => {
    const date = twDate(now.getTime() - (days - 1 - i) * 864e5);
    const refs = daily?.[date]?.referrers ?? {};
    return [date, Object.entries(refs).reduce((n, [host, c]) => (isYoutubeReferrer(host) ? n + c : n), 0)];
  });
}

export const readYoutubeReferrals = (days: number, now = new Date()) => youtubeReferralsByDay(readDetail()?.daily, days, now);

/** 影片「比昨天多幾次觀看」：拿今天跟前一個有紀錄的日子比；沒有前一天的紀錄回 null */
export function viewDeltas(history: YtCache["history"], videos: YtVideo[]): Record<string, number | null> {
  const dates = Object.keys(history).toSorted();
  const today = history[dates.at(-1) ?? ""];
  const prev = history[dates.at(-2) ?? ""];
  return Object.fromEntries(
    videos.map((v) => [v.id, today && prev && v.id in prev.byVideo ? (today.byVideo[v.id] ?? v.views) - prev.byVideo[v.id] : null]),
  );
}

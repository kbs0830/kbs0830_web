import "server-only";
import { dataFile } from "@/shared/server/data-file";
import { readChangelog, type ChangelogEntry } from "@/features/ops/lib/changelog";
import { readDeploys, type Deploy } from "@/features/ops/lib/status";
import { twDate } from "@scripts/lib/tw-time.js";
import { summarize, readState } from "@scripts/lib/radar.js";

// /now 的「活的」部分（2026-12-01 改版）：全部從網站已經有的資料彙整，不另外維護。
//   - 部署：logs/deploy.log（/status 同一份）最近 7 天成功的次數
//   - 更新：/changelog 同一份 feat 清單的前 3 則（只有中文）
//   - 雷達：/api/radar 同一個 summarize()——只有今天幾架、最多同時、最常出現的航空公司，沒有位置
// 沒資料的欄位回 null／空陣列，畫面整塊不顯示。

export const STALE_DAYS = 30;
const DAY = 86400_000;

export interface NowLive {
  deploys7: number | null;
  features: ChangelogEntry[];
  radar: { unique: number; peak: number; airline: { code: string; name: string } | null } | null;
}

/** 手寫那段「最後更新」過了幾天（日期是 YYYY-MM-DD，台灣日期） */
export function daysSince(date: string, now: number): number {
  const today = Date.parse(`${twDate(now)}T00:00:00Z`);
  return Math.floor((today - Date.parse(`${date}T00:00:00Z`)) / DAY);
}

export const isStale = (date: string, now: number) => daysSince(date, now) > STALE_DAYS;

/** 純函式：最近 7 天成功的部署次數；log 讀不到（空）回 null */
export function countDeploys7(deploys: Deploy[], now: number): number | null {
  if (!deploys.length) return null;
  const since = now - 7 * DAY;
  return deploys.filter((d) => d.result === "ok" && Date.parse(d.start) >= since).length;
}

type RadarSummary = { configured?: boolean; today?: { unique: number; peak: number; airlines?: { code: string; name: string }[] } };

/** 純函式：雷達今天的數字；沒設定或今天 0 架就是 null */
export function radarToday(s: RadarSummary | null | undefined): NowLive["radar"] {
  if (!s?.configured || !s.today || s.today.unique <= 0) return null;
  return { unique: s.today.unique, peak: s.today.peak, airline: s.today.airlines?.[0] ?? null };
}

export function loadNowLive(now: number): NowLive {
  const deploys7 = countDeploys7(readDeploys(), now);
  return {
    deploys7: deploys7 || null,
    features: readChangelog().slice(0, 3),
    radar: radarToday(summarize(readState(dataFile("RADAR_FILE", "radar.json")), now)),
  };
}

import "server-only";
import { dataFile } from "@/lib/data-file";
import { readState, summarize } from "../../../scripts/lib/radar.js";
import { SITE_URL } from "@/lib/site/site";

// 自家 ADS-B 雷達的統計（/api/radar 網站自用、/api/v1/radar 公開版、MCP radar_stats 共用同一份讀取邏輯，2026-12-03）。
// 資料是 scripts/server.js 每 5 秒讀雷達後寫的 data/radar.json；`next dev` 沒有 RADAR_FILE 就退回專案根目錄的 data/radar.json。
export const radarFile = () => dataFile("RADAR_FILE", "radar.json");

interface AirlineCount {
  code: string;
  name: string;
  n: number;
}

/**
 * 公開版（統計）：只有「幾架、哪些航空公司、在線率」。
 * 刻意用白名單一個一個挑欄位：以後 summarize() 多出什麼欄位，都不會自動跑到公開 API 去。
 * 沒有座標、距離、涵蓋範圍、icao24、機尾號。
 */
export function apiRadar(now = Date.now()) {
  const s = summarize(readState(radarFile()), now) as
    | { configured: false }
    | {
        configured: true;
        online: boolean;
        aircraftNow: number;
        lastAircraftAt: number | null;
        today: { unique: number; flights: number; peak: number; airlines: AirlineCount[] };
        week: { unique: number; uptime: number | null };
        since: string;
      };
  if (!s.configured) return { configured: false as const, url: `${SITE_URL}/radar` };
  return {
    configured: true as const,
    online: s.online,
    aircraftNow: s.aircraftNow,
    lastAircraftAt: s.lastAircraftAt ? new Date(s.lastAircraftAt).toISOString() : null,
    today: {
      unique: s.today.unique,
      flights: s.today.flights,
      peak: s.today.peak,
      airlines: s.today.airlines.map((a) => ({ code: a.code, name: a.name, aircraft: a.n })),
    },
    week: { unique: s.week.unique, uptimePercent: s.week.uptime },
    since: s.since,
    url: `${SITE_URL}/radar`,
  };
}

/**
 * 首頁手機旗艦（雷達）卡片的「總共收到幾架次」（2026-12-08，使用者：「不要寫解碼數，你就寫總共收到幾架」）。
 * 每天不重複的架數加總（同一架飛機隔天再來算第二次，所以是「架次」；/radar 的「累計 N 架次」同一個算法）。
 * 起算日用 days 裡最早的一天，不用 state.since：days 只留 KEEP_DAYS（120）天，滿 120 天後最早的會被刪，
 * 寫 since 的話「從 X 開始」跟數字會對不上。只回數字跟日期，沒有位置、涵蓋範圍。沒設定／沒資料回 null
 */
export function radarTotal(): { unique: number; from: string } | null {
  const s = readState(radarFile()) as { status?: unknown; days?: Record<string, { unique?: number }> } | null;
  if (!s?.status || !s.days) return null;
  const dates = Object.keys(s.days).sort();
  if (dates.length === 0) return null;
  const unique = dates.reduce((n, d) => n + (s.days![d].unique ?? 0), 0);
  return { unique, from: dates[0] };
}

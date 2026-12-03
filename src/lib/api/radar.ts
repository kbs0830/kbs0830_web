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

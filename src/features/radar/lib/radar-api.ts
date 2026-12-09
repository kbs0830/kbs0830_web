import "server-only";
import { dataFile } from "@/shared/server/data-file";
import { readState, summarize, totals } from "@scripts/lib/radar.js";
import { SITE_URL } from "@/shared/site/site";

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
 * 首頁雷達「總共收到幾架次」（2026-12-08 使用者：「不要寫解碼數，你就寫總共收到幾架」；12-09：「永不歸零」，手機旗艦卡與桌機作品列都用這個）。
 * 每天不重複的架數加總（同一架飛機隔天再來算第二次，所以是「架次」；/radar 的「累計 N 架次」同一個數字）。
 * 累計＝scripts/lib/radar.js 的 totals()：已超過 120 天被刪掉的日子（state.archived）＋還留著的日子，
 * 所以數字只會增加、起算日是第一次記錄那天（state.since），不會跟著 120 天滑動。
 * 讀不到累計（還沒有 archived 的舊檔）就是 120 天內的加總，不是 0；沒設定／檔案壞掉／沒資料回 null。
 * 只回數字跟日期，沒有位置、涵蓋範圍
 */
export function radarTotal(): { unique: number; from: string } | null {
  const s = readState(radarFile()) as { status?: unknown } | null;
  if (!s?.status) return null;
  const t = totals(s) as { unique: number; from: string } | null;
  return t ? { unique: t.unique, from: t.from } : null;
}

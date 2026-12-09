import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile } from "@/shared/server/data-file";

// 雷達「歷史回補」檔（2026-12-03）：scripts/backfill-adsblol.mjs 從 adsb.lol 公開的每日 ADS-B 歷史檔取出高雄周邊的逐架次資料，
// 放在 data/radar-history/YYYY-MM-DD-flights.csv ＋ daily-history.csv。⚠️ 這不是自家接收器的資料，頁面上一定要標來源與授權。
// 對外的檔名固定成 history-YYYY-MM-DD-flights.csv／history-daily.csv（單一路徑段，API 的 [file] 也吃得下），這裡再對回磁碟上的檔案；
// 白名單之外一律不認（擋路徑穿越）。授權：ODbL 1.0，出處 adsb.lol。

export const HISTORY_SOURCE = { name: "adsb.lol", url: "https://www.adsb.lol/docs/open-data/historical", license: "ODbL 1.0", licenseUrl: "https://opendatacommons.org/licenses/odbl/1.0/" } as const;

export const radarHistoryDir = () => process.env.RADAR_HISTORY_DIR || dataFile(null, "radar-history");

export const HISTORY_DAILY_NAME = "history-daily.csv";
const FLIGHTS_RE = /^history-(\d{4}-\d{2}-\d{2})-flights\.csv$/;

export const isHistoryName = (name: string): boolean => name === HISTORY_DAILY_NAME || FLIGHTS_RE.test(name);
export const historyKindOf = (name: string): "history-daily" | "history-flights" => (name === HISTORY_DAILY_NAME ? "history-daily" : "history-flights");
const diskName = (name: string) => (name === HISTORY_DAILY_NAME ? "daily-history.csv" : name.slice("history-".length));

export function readHistoryCsv(name: string): Buffer | null {
  if (!isHistoryName(name)) return null;
  try {
    return fs.readFileSync(path.join(radarHistoryDir(), diskName(name)));
  } catch {
    return null;
  }
}

export type HistoryFile = { name: string; date: string; bytes: number; mtimeMs: number };

/** 逐日檔案清單（新到舊）；沒有資料夾回空陣列 */
export function listHistoryFiles(): HistoryFile[] {
  const dir = radarHistoryDir();
  let names: string[] = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .flatMap((n) => {
      const m = /^(\d{4}-\d{2}-\d{2})-flights\.csv$/.exec(n);
      if (!m) return [];
      try {
        const st = fs.statSync(path.join(dir, n));
        return [{ name: `history-${n}`, date: m[1]!, bytes: st.size, mtimeMs: st.mtimeMs }];
      } catch {
        return [];
      }
    })
    .toSorted((a, b) => (a.date < b.date ? 1 : -1));
}

export function historyDailyFile(): { name: string; bytes: number; mtimeMs: number } | null {
  try {
    const st = fs.statSync(path.join(radarHistoryDir(), "daily-history.csv"));
    return { name: HISTORY_DAILY_NAME, bytes: st.size, mtimeMs: st.mtimeMs };
  } catch {
    return null;
  }
}

import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile } from "@/lib/data-file";
import { KEEP_DAYS, listFiles } from "../../../scripts/lib/radar-flights.js";

// 雷達每小時 CSV（2026-12-03）：scripts/lib/radar-flights.js 在 server.js 的輪詢裡每小時整點後把上一小時附加進
// data/radar-csv/YYYY-MM-DD-flights.csv（每一架次一列）與 …-hourly.csv（每小時彙總）。這裡列檔案、讓 /api/admin/radar-csv 讀。
// ⚠️ 這是「站長後台」完整版（有 ICAO 位址、起降地、最低高度），只有後台登入驗證過才下載得到；公開版欄位設計見 radar-flights.js 的 PUBLIC_COLUMNS。

export const RADAR_CSV_KEEP_DAYS: number = KEEP_DAYS;
export const radarCsvDir = () => process.env.RADAR_CSV_DIR || dataFile(null, "radar-csv");

export type RadarCsvFile = { name: string; date: string; kind: "flights" | "hourly"; bytes: number; mtimeMs: number };

export const listRadarCsv = (): RadarCsvFile[] => listFiles(radarCsvDir()) as RadarCsvFile[];

/** 只認 YYYY-MM-DD-flights|hourly.csv 這種檔名（擋掉路徑穿越）；沒有這個檔回 null */
export function readRadarCsv(name: string): Buffer | null {
  if (!/^\d{4}-\d{2}-\d{2}-(flights|hourly)\.csv$/.test(name)) return null;
  try {
    return fs.readFileSync(path.join(radarCsvDir(), name));
  } catch {
    return null;
  }
}

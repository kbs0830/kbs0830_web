import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile } from "@/shared/server/data-file";
import { KEEP_DAYS, TRACK_KEEP_DAYS, DAILY_HISTORY_FILE, dailyHistoryInfo, listFiles, listTrackFiles } from "@scripts/lib/radar-flights.js";
import { toPublicCsv, type CsvKind } from "@/features/radar-data/lib/public-csv";
import { historyDailyFile, historyKindOf, isHistoryName, listHistoryFiles, readHistoryCsv } from "@/features/radar-data/lib/history";

// 雷達每小時 CSV（2026-12-03）：scripts/lib/radar-flights.js 在 server.js 的輪詢裡每小時整點後把上一小時附加進
// data/radar-csv/YYYY-MM-DD-flights.csv（每一架次一列）與 …-hourly.csv（每小時彙總）。這裡列檔案、讓 /api/admin/radar-csv 讀。
// ⚠️ 這是「站長後台」完整版（有 ICAO 位址、起降地、最低高度），只有後台登入驗證過才下載得到；公開版欄位設計見 radar-flights.js 的 PUBLIC_COLUMNS。

export const RADAR_CSV_KEEP_DAYS: number = KEEP_DAYS;
export const radarCsvDir = () => process.env.RADAR_CSV_DIR || dataFile(null, "radar-csv");

export type RadarCsvFile = { name: string; date: string; kind: "flights" | "hourly"; bytes: number; mtimeMs: number };

export const listRadarCsv = (): RadarCsvFile[] => listFiles(radarCsvDir()) as RadarCsvFile[];

export const DAILY_HISTORY_NAME: string = DAILY_HISTORY_FILE;
export type DailyHistoryFile = { name: string; bytes: number; mtimeMs: number };
/** 每日歷史（daily-history.csv，11/21 起的每日統計；沒有檔案回 null） */
export const dailyHistoryFile = (): DailyHistoryFile | null => dailyHistoryInfo(radarCsvDir()) as DailyHistoryFile | null;
/** 檔名白名單：YYYY-MM-DD-flights|hourly.csv 加固定檔名 daily-history.csv，其他一律不認（擋掉路徑穿越） */
export const isRadarCsvName = (name: string): boolean => name === DAILY_HISTORY_NAME || isHistoryName(name) || /^\d{4}-\d{2}-\d{2}-(flights|hourly)\.csv$/.test(name);

// ── 航跡點檔（YYYY-MM-DD-tracks.csv，有經緯度）：只給站長後台 ──
// ⚠️ 絕對不能進上面的 isRadarCsvName（那是 nkust 帳號下載頁與 API 共用的白名單）：大量位置點會畫出接收涵蓋範圍、推出接收器（站長家）的位置。
// 後台的下載 API 另外用 readRadarTrack，nkust 的 readPublicRadarCsv／listPublicRadarCsv 都碰不到它（有測試擋）。
export const RADAR_TRACK_KEEP_DAYS: number = TRACK_KEEP_DAYS;
export type RadarTrackFile = { name: string; date: string; kind: "tracks"; bytes: number; mtimeMs: number };
export const listRadarTracks = (): RadarTrackFile[] => listTrackFiles(radarCsvDir()) as RadarTrackFile[];
export const isRadarTrackName = (name: string): boolean => /^\d{4}-\d{2}-\d{2}-tracks\.csv$/.test(name);
export function readRadarTrack(name: string): Buffer | null {
  if (!isRadarTrackName(name)) return null;
  try {
    return fs.readFileSync(path.join(radarCsvDir(), name));
  } catch {
    return null;
  }
}

/** 沒有這個檔回 null；檔名不在白名單也回 null */
export function readRadarCsv(name: string): Buffer | null {
  if (!isRadarCsvName(name)) return null;
  if (isHistoryName(name)) return readHistoryCsv(name); // adsb.lol 歷史回補（data/radar-history/）
  try {
    return fs.readFileSync(path.join(radarCsvDir(), name));
  } catch {
    return null;
  }
}

// ── /radar-data 用的公開版（拿掉位置類欄位，見 features/radar-data/lib/public-csv.ts）──
const csvKindOf = (name: string): CsvKind => (isHistoryName(name) ? historyKindOf(name) : name === DAILY_HISTORY_NAME ? "daily" : name.endsWith("-hourly.csv") ? "hourly" : "flights");

/** 公開版檔案內容（檔名白名單同 readRadarCsv）；沒有這個檔回 null */
export function readPublicRadarCsv(name: string): Buffer | null {
  const full = readRadarCsv(name);
  return full ? Buffer.from(toPublicCsv(csvKindOf(name), full.toString("utf8")), "utf8") : null;
}

// 列表要顯示公開版的大小：轉一次記起來（檔名＋大小＋修改時間不變就不重轉）
const publicSizes = new Map<string, number>();
export const listPublicRadarCsv = (): RadarCsvFile[] =>
  listRadarCsv().map((f) => {
    const key = `${f.name}:${f.bytes}:${f.mtimeMs}`;
    let bytes = publicSizes.get(key);
    if (bytes === undefined) {
      bytes = readPublicRadarCsv(f.name)?.length ?? 0;
      if (publicSizes.size > 400) publicSizes.clear();
      publicSizes.set(key, bytes);
    }
    return { ...f, bytes };
  });

/** 公開版的每日歷史檔資訊（全是彙總數字，公開版內容與完整版相同；大小用實際輸出的算） */
export function publicDailyHistoryFile(): DailyHistoryFile | null {
  const f = dailyHistoryFile();
  return f ? { ...f, bytes: readPublicRadarCsv(f.name)?.length ?? f.bytes } : null;
}

// ── adsb.lol 歷史回補檔（data/radar-history/，見 features/radar-data/lib/history.ts；不是自家接收器的資料）──
export type PublicHistoryFile = { name: string; date: string; bytes: number; mtimeMs: number };
const historySizes = new Map<string, number>();
/** 逐日檔案清單（新到舊），大小是公開版輸出的大小（轉一次記起來） */
export const listPublicHistory = (): PublicHistoryFile[] =>
  listHistoryFiles().map((f) => {
    const key = `${f.name}:${f.bytes}:${f.mtimeMs}`;
    let bytes = historySizes.get(key);
    if (bytes === undefined) {
      bytes = readPublicRadarCsv(f.name)?.length ?? 0;
      if (historySizes.size > 400) historySizes.clear();
      historySizes.set(key, bytes);
    }
    return { ...f, bytes };
  });
/** 歷史每日統計（公開版） */
export function publicHistoryDaily(): DailyHistoryFile | null {
  const f = historyDailyFile();
  return f ? { ...f, bytes: readPublicRadarCsv(f.name)?.length ?? f.bytes } : null;
}

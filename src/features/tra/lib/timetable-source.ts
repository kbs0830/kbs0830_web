import "server-only";
import fs from "node:fs";
import path from "node:path";
import { twYmd } from "@/shared/format";
import { cached, fetchText } from "@/shared/server/live-cache";
import { dataFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";
import { expandTrain, type Model } from "./crossing";
import { parseTimetable, type DayTimetable } from "./timetable";

// 台鐵每日時刻表的伺服器端取得（2026-12-02）。
// 來源：政府資料開放平臺「鐵路時刻表」（國營臺灣鐵路股份有限公司，政府資料開放授權條款第 1 版，免金鑰）
//   清單頁列出之後約 60 天、每天一個 YYYYMMDD.json（約 2 MB）；清單裡每個檔案是一條帶 id 的網址，
//   直接用 .../JSON/YYYYMMDD.json 會被台鐵的防火牆擋掉（Request Rejected），所以先讀清單、再抓檔。
// 為什麼不 build 前抓一份：班表一天一份、要看未來 60 天，build 只能放一天；伺服器抓檔＋記憶體快取，
// 頁面第一次查某天才抓（2 MB），之後 6 小時內都用記憶體；抓失敗給上次成功的，伺服器重開後沒有記憶體就讀磁碟上的備份（data/tra-day-YYYYMMDD.json）。
// 訪客的瀏覽器不連台鐵，查詢結果由 /api/tra/crossing 算好只回幾十 KB。

const ODS = "https://ods.railway.gov.tw";
const LIST_URL = `${ODS}/tra-ods-web/ods/download/dataResource/railway_schedule/JSON/list`;
export const DAY_TTL_MS = 6 * 3600_000;

export interface DayData {
  day: DayTimetable;
  models: Model[];
  /** 這份資料什麼時候抓的（ms） */
  fetchedAt: number;
}

/** 清單頁 → { "YYYYMMDD": 絕對網址 } */
export function parseList(html: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of html.matchAll(/href="([^"]+)">(\d{8})\.json</g)) out.set(m[2], new URL(m[1], ODS).toString());
  return out;
}

function build(day: DayTimetable, fetchedAt: number): DayData {
  const models: Model[] = [];
  for (const t of day.trains) {
    const m = expandTrain(t);
    if (m) models.push(m);
  }
  return { day, models, fetchedAt };
}

const diskFile = (date: string) => dataFile(null, `tra-day-${date}.json`);
const DAY_FILE = /^tra-day-(\d{4}-\d{2}-\d{2})\.json$/;

/**
 * 刪掉 today（台灣日期 YYYY-MM-DD）之前的備份（2026-12-13 健檢 §8.2：一天一個約 2 MB，以前從不清，data/ 越堆越多）。
 * 過去的班表不會再有人查（頁面只給今天起 60 天）。回傳刪掉的檔名；刪不掉的跳過，不影響查詢
 */
export function pruneOldDays(dir: string, today: string): string[] {
  const removed: string[] = [];
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return removed;
  }
  for (const name of names) {
    const m = DAY_FILE.exec(name);
    if (!m || m[1] >= today) continue;
    try {
      fs.rmSync(path.join(dir, name), { force: true });
      removed.push(name);
    } catch {
      // 被鎖住之類：下次寫入再清
    }
  }
  return removed;
}

async function loadFromOds(date: string): Promise<DayData> {
  const key = date.replaceAll("-", "");
  const list = await cached("tra:list", 3600_000, async () => parseList(await fetchText(LIST_URL, 20_000)));
  const url = list?.value.get(key);
  if (!url) throw new Error(`台鐵清單裡沒有 ${date}`);
  const day = parseTimetable(JSON.parse(await fetchText(url, 45_000)), date);
  if (day.trains.length < 100) throw new Error(`${date} 的班次只有 ${day.trains.length} 班，不像完整班表`);
  // 原子寫入（writeJsonFile 預設先寫 .<pid>.tmp 再改名，寫到一半斷電不會留下壞檔）；寫成功才清舊的
  const file = diskFile(date);
  if (writeJsonFile(file, { fetchedAt: Date.now(), day }, { atomic: true })) pruneOldDays(path.dirname(file), twYmd(Date.now()));
  return build(day, Date.now());
}

/** 某天的班表；抓不到 ODS 就給上次成功的（記憶體 → 磁碟備份），都沒有回 null */
export async function getDay(date: string): Promise<{ data: DayData; stale: boolean } | null> {
  const hit = await cached(`tra:day:${date}`, DAY_TTL_MS, () => loadFromOds(date), { failRetryMs: 120_000 });
  if (hit) return { data: hit.value, stale: hit.stale };
  const disk = readJsonFile<{ fetchedAt: number; day: DayTimetable }>(diskFile(date));
  if (disk?.day?.trains?.length) return { data: build(disk.day, disk.fetchedAt), stale: true };
  return null;
}

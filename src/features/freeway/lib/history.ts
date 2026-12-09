import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile } from "@/shared/server/data-file";
import { twStamp } from "@/shared/format";
import type { Snapshot } from "./model";

// 國道即時路況歷史存檔（2026-12-07）：每次 live.ts 真的打到 TDX 成功，就把精簡版附加寫進 data/freeway-history/YYYY-MM-DD.jsonl（台灣日期）。
// 目的：元旦連假（12/31～1/3）先出「實測塞車時段」，春節前做預測頁。只存頁面本來就抓到的那份，不另外打 TDX。
//
// 檔案格式（jsonl，一行一筆）：
//   {"ids":["id1","id2",…]}                      ← 標頭：路段 id 清單（每個檔案第一行；路段集合有變才再寫一行新的，讀的人以「上一個標頭」為準）
//   {"t":1765100000,"s":[98,95,0,…],"l":"11011…"}  ← 資料：t＝抓取時間（unix 秒）、s＝各路段時速 km/h（四捨五入整數，0＝這次沒資料）、l＝壅塞等級字串（1～5，0＝沒資料），都跟標頭 ids 同順序
// 大小估算（464 段）：每行約 s 464×3.6 字元 ≈ 1.7KB ＋ l 464 ＋ 外框 ≈ 2.2KB；5 分鐘一筆＝288 筆／天 ≈ 0.63MB／天（目標 < 2MB，不用降精度）；
//   一年約 230MB、400 天約 250MB。通勤高峰時速是三位數與兩位數混合，估算已含。
// 通過時間（TravelTime）沒存：= 路段長度 ÷ 時速，要的話用 sections.json 的 len 回推。
// 寫入：同步 appendFileSync（一行 2KB 不拖慢任何事），由 live.ts 抓成功時用 setImmediate 排到回應之後。
// 測試站：DATA_DIR 指到暫存區（test-server.js 會設），也可用 FREEWAY_HISTORY_DIR 直接指定。

export const KEEP_DAYS = 400;

export const historyDir = () => process.env.FREEWAY_HISTORY_DIR || dataFile(null, "freeway-history");
const dayOf = (ms: number) => twStamp(ms).slice(0, 10);

export interface HistoryRow {
  t: number;
  /** id → { speed, level }，沒資料的路段不會出現 */
  sections: Map<string, { speed: number; level: number }>;
}

/** 一筆快照壓成 data 行（ids 是目前標頭的路段順序） */
export function encodeRow(snap: Snapshot, ids: string[], atMs: number): string {
  const by = new Map(snap.sections.map((s) => [s.id, s]));
  const speeds: number[] = [];
  let levels = "";
  for (const id of ids) {
    const s = by.get(id);
    speeds.push(s ? Math.max(1, Math.round(s.speed)) : 0);
    levels += s ? String(s.level) : "0";
  }
  return JSON.stringify({ t: Math.floor(atMs / 1000), s: speeds, l: levels });
}

/** 讀一個檔案的全部資料行（壞行跳過；標頭換過也能對上） */
export function decodeFile(text: string): HistoryRow[] {
  const rows: HistoryRow[] = [];
  let ids: string[] = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    let o: { ids?: string[]; t?: number; s?: number[]; l?: string };
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (Array.isArray(o.ids)) {
      ids = o.ids;
      continue;
    }
    if (typeof o.t !== "number" || !Array.isArray(o.s) || typeof o.l !== "string") continue;
    const sections = new Map<string, { speed: number; level: number }>();
    ids.forEach((id, i) => {
      const speed = o.s![i];
      if (speed > 0) sections.set(id, { speed, level: Number(o.l![i]) });
    });
    rows.push({ t: o.t, sections });
  }
  return rows;
}

/** 刪掉超過 keepDays 的檔案（檔名是台灣日期，字串比較即可）。回傳刪了幾個 */
export function pruneHistory(dir = historyDir(), nowMs = Date.now(), keepDays = KEEP_DAYS): number {
  let n = 0;
  try {
    const cutoff = dayOf(nowMs - keepDays * 86_400_000);
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(f);
      if (m && m[1] < cutoff) {
        fs.rmSync(path.join(dir, f), { force: true });
        n++;
      }
    }
  } catch {
    // 資料夾還不存在
  }
  return n;
}

let lastT = 0;
let lastDay = "";
let headerIds = "";

/** 附加一筆。同一個抓取時間（同一份快取）不重複寫；失敗只記 warn，不丟例外。回傳有沒有寫 */
export function recordSnapshot(snap: Snapshot, atMs = Date.now(), dir = historyDir()): boolean {
  try {
    const t = Math.floor(atMs / 1000);
    if (t <= lastT) return false;
    const ids = snap.sections.map((s) => s.id).sort();
    const idKey = ids.join(",");
    const day = dayOf(atMs);
    const file = path.join(dir, `${day}.jsonl`);
    fs.mkdirSync(dir, { recursive: true });
    const isNewFile = !fs.existsSync(file);
    let out = "";
    if (isNewFile || idKey !== headerIds || day !== lastDay) {
      // 換日、新檔、或重啟後第一筆：沿用檔案裡最後一個標頭即可，不一樣才寫新標頭
      const last = isNewFile ? "" : lastHeader(file);
      if (last !== idKey) out += JSON.stringify({ ids }) + "\n";
    }
    out += encodeRow(snap, ids, atMs) + "\n";
    fs.appendFileSync(file, out);
    if (day !== lastDay) pruneHistory(dir, atMs);
    lastT = t;
    lastDay = day;
    headerIds = idKey;
    return true;
  } catch (e) {
    console.warn(`[freeway-history] 寫入失敗：${e instanceof Error ? e.message : e}`);
    return false;
  }
}

function lastHeader(file: string): string {
  let last = "";
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (line.startsWith('{"ids"')) {
      try {
        last = (JSON.parse(line) as { ids: string[] }).ids.join(",");
      } catch {}
    }
  }
  return last;
}

/** 測試用 */
export function _resetHistoryForTest() {
  lastT = 0;
  lastDay = "";
  headerIds = "";
}

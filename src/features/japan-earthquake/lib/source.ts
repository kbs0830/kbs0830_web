import "server-only"; // 抓氣象廳、讀寫 data/：只在伺服器跑，瀏覽器不連 jma.go.jp（CSP 不用改、不把訪客 IP 給別人）
import { dataFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";
import { fetchJson } from "@/shared/server/live-cache";
import { parseQuakeList, type Quake, type QuakeNotice } from "@/features/japan-earthquake/lib/parse";

// 氣象廳地震清單的伺服器端快取（/tools/japan-earthquake，2026-12-08）。
// 使用者：外部 API「不要太頻繁，像在攻擊對方」→ **最快 3 分鐘抓一次**，抓失敗也算一次（失敗後 3 分鐘內不重試）。
// 跟 live-cache 同一個想法（伺服器抓、失敗給上次資料、同時只抓一次），差別是快照存在 data/jma-quake.json 而不是只放記憶體：
//   - 部署重啟後不用馬上再抓一次，3 分鐘的間隔跨重啟也成立；氣象廳掛掉又剛好重啟，畫面照樣有上一份
//   - E2E 不打氣象廳：測試站設 JMA_QUAKE_OFFLINE=1（只讀快照），e2e/japan-earthquake.spec.ts 在測試站的暫存 data/ 寫快照決定畫面
// 快照只存解析後的結果（最新 150 筆，約 40 KB），不存原始 list.json（約 260 KB）。

export const QUAKE_URL = "https://www.jma.go.jp/bosai/quake/data/list.json";
export const QUAKE_TTL_MS = 3 * 60_000;
const KEEP = 150;

export interface QuakeSnapshot {
  v: 1;
  /** 上一次「去問氣象廳」的時間（成功失敗都算），3 分鐘內不再問 */
  checkedAt: number;
  /** 上一次成功的時間；從來沒成功過是 0 */
  at: number;
  /** 最近一次去問是失敗的（畫面上標「這是 N 分鐘前的資料」） */
  failed: boolean;
  quakes: Quake[];
  notices: QuakeNotice[];
}

export interface QuakeFeed {
  quakes: Quake[];
  notices: QuakeNotice[];
  /** 資料是什麼時候從氣象廳拿到的；null＝從來沒拿到過 */
  at: number | null;
  /** 最近一次重抓失敗，現在給的是舊資料 */
  stale: boolean;
}

const snapshotFile = () => dataFile("JMA_QUAKE_FILE", "jma-quake.json");

function isSnapshot(v: unknown): v is QuakeSnapshot {
  const s = v as QuakeSnapshot | null;
  return !!s && s.v === 1 && typeof s.checkedAt === "number" && typeof s.at === "number" && Array.isArray(s.quakes) && Array.isArray(s.notices);
}

const toFeed = (s: QuakeSnapshot | null): QuakeFeed =>
  !s || s.at === 0 ? { quakes: [], notices: [], at: null, stale: !!s?.failed } : { quakes: s.quakes, notices: s.notices, at: s.at, stale: s.failed };

async function refresh(file: string, prev: QuakeSnapshot | null, now: number): Promise<QuakeSnapshot> {
  try {
    const { quakes, notices } = parseQuakeList(await fetchJson(QUAKE_URL, 10_000));
    const snap: QuakeSnapshot = { v: 1, checkedAt: now, at: now, failed: false, quakes: quakes.slice(0, KEEP), notices: notices.slice(0, 10) };
    writeJsonFile(file, snap, { atomic: true });
    return snap;
  } catch (err) {
    console.warn(`[jma-quake] 抓不到：${err instanceof Error ? err.message : err}`);
    const snap: QuakeSnapshot = prev ? { ...prev, checkedAt: now, failed: true } : { v: 1, checkedAt: now, at: 0, failed: true, quakes: [], notices: [] };
    writeJsonFile(file, snap, { atomic: true });
    return snap;
  }
}

// 同一時間只抓一次（很多人同時打開頁面也只有一個請求出去）；掛在 globalThis，頁面跟 route 分開打包也共用（見 live-cache.ts）
const g = globalThis as { __kbsJmaQuake?: Promise<QuakeSnapshot> };

/** 頁面用：拿最新的地震清單。3 分鐘內問過就直接讀快照，不連氣象廳 */
export async function getQuakeFeed(now = Date.now()): Promise<QuakeFeed> {
  const file = snapshotFile();
  const raw = readJsonFile<unknown>(file);
  const snap = isSnapshot(raw) ? raw : null;
  // 測試站（scripts/test-server.js 設 JMA_QUAKE_OFFLINE=1）：只讀快照、永遠不連氣象廳；E2E 自己寫快照決定畫面（有資料／舊資料／沒資料）
  if (process.env.JMA_QUAKE_OFFLINE === "1") return toFeed(snap);
  if (snap && now - snap.checkedAt >= 0 && now - snap.checkedAt < QUAKE_TTL_MS) return toFeed(snap);
  g.__kbsJmaQuake ??= refresh(file, snap, now).finally(() => {
    g.__kbsJmaQuake = undefined;
  });
  return toFeed(await g.__kbsJmaQuake);
}

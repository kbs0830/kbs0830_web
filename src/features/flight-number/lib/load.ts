import "server-only";
import { connection } from "next/server";
import { getBoards } from "@/features/airports/lib/airport-board";
import { readDelays } from "@/features/airports/lib/airport-delay-recorder";
import { buildLookup, type Lookup } from "@/features/flight-number/lib/lookup";
import { dataFile } from "@/shared/server/data-file";
import { lookupFlight, readIndex } from "@scripts/lib/radar-callsigns.js";

// 班號查詢的資料載入（2026-12-10）：讀站上現有的資料來源，交給 lookup.ts 的純函式組成結果。
//   - 看板：getBoards()（3 分鐘快取、機場掛了給上一次的），不另外抓機場網站
//   - 小港看板歷史：readDelays()（data/airport-delays.json，120 KB～400 KB，頁面請求多時用 30 秒記憶體快取，避免每次重新解析）
//   - 雷達：data/radar-callsigns.json 的日期索引（跟 /api/radar/flight 同一份），只取日期，不含時間與位置
// 同步讀檔 → 一定要先 await connection()（Cache Components：不然 build 時跑一次就凍結）；Date.now() 也在這之後。

const MEMO_MS = 30_000;
let delaysMemo: { at: number; value: ReturnType<typeof readDelays> } | null = null;
let radarMemo: { at: number; value: ReturnType<typeof readIndex> } | null = null;

const delays = (now: number) => {
  if (!delaysMemo || now - delaysMemo.at > MEMO_MS) delaysMemo = { at: now, value: readDelays() };
  return delaysMemo.value;
};
const radarIndex = (now: number) => {
  if (!radarMemo || now - radarMemo.at > MEMO_MS) radarMemo = { at: now, value: readIndex(dataFile("RADAR_CALLSIGNS_FILE", "radar-callsigns.json")) };
  return radarMemo.value;
};

export async function loadLookup(input: string): Promise<Lookup> {
  await connection();
  if (!input.trim()) return { kind: "empty" };
  const now = Date.now();
  const boards = await getBoards();
  const index = radarIndex(now);
  return buildLookup(input, {
    now,
    khh: boards.khh?.value ?? null,
    fuk: boards.fuk?.value ?? null,
    delays: delays(now),
    radar: (key) => {
      if (!index) return null;
      const r = lookupFlight(index, key);
      return r ? { days: r.days, hits: r.hits, last: r.last } : null;
    },
  });
}

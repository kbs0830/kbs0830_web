import "server-only";
import { tdxCached } from "@/shared/tdx/client";
import { joinRows, parseLive, type Row, type Snapshot, type Section, type LiveSection } from "./model";
import sectionsFile from "../data/sections.json";
import { recordSnapshot } from "./history";

// 國道即時路況的取得（2026-12-06，/tools/freeway）。
// 端點：TDX /v2/Road/Traffic/Live/Freeway，一次回全國 464 段（約 220KB），來源每 60 秒更新。
// 快取 5 分鐘（使用者要求「全站每 5 分鐘最多 1 次」）：不管多少訪客同時開，伺服器每 5 分鐘只打 1 次。
//
// 每分鐘 TDX 用量（這把學生研究版金鑰整把全站共用，上限每分鐘 5 次，client.ts 內部上限 4）：
//   正常：1 次／5 分鐘 ＝ 0.2 次／分鐘（token 24 小時換一次，不算在這裡）
//   TDX 掛掉：tdxGet 最多試 3 次（間隔 0.6、1.2 秒），之後 live-cache 的 failRetryMs 30 秒內不再試 → 最壞約 3 次／30 秒 ＝ 6 次／分鐘，
//     但 client.ts 的滑動視窗把每分鐘上限壓在 4；收到 429 後整把金鑰冷卻，這支直接給上一次的資料
//   → 正常時只佔 4%（0.2／5），不會擠到台鐵即時（每 3 分鐘 1 次）與高鐵座位
// 失敗給上一次的資料，並帶 stale＋資料時間，頁面標「更新於 HH:MM」。
// 每次抓成功順便附加寫一筆歷史（features/freeway/lib/history.ts）；沒訪客時由 recorder.ts 每 60 秒呼叫本函式維持 5 分鐘一筆。
// 路段名稱、起訖、里程來自 sections.json（scripts/build-freeway-sections.mjs 建置時抓，執行時不打）。
export const FREEWAY_TTL_MS = 300_000;

export const SECTIONS = (sectionsFile as { sections: Section[] }).sections;
export const SECTIONS_UPDATED = (sectionsFile as { updated: string | null }).updated;

export interface FreewayData {
  snapshot: Snapshot;
  rows: Row[];
  liveById: Map<string, LiveSection>;
  /** 最近一次重抓失敗、現在給的是上一次的資料 */
  stale: boolean;
  /** 這份資料什麼時候抓到的（ms）；頁面標「更新於」用這個，不是來源時間 */
  fetchedAt: number;
}

/** 完全沒有資料（金鑰沒設、TDX 一直掛）回 null，頁面顯示「暫時拿不到」 */
export async function getFreeway(): Promise<FreewayData | null> {
  const hit = await tdxCached("freeway-live", FREEWAY_TTL_MS, "/v2/Road/Traffic/Live/Freeway", (raw: unknown, { fromDisk }) => {
    const snap = parseLive(raw);
    if (fromDisk) return snap; // 從磁碟讀回來的舊資料：不記 log、不寫歷史（時間是舊的）
    // 每次真的打到 TDX 就記一行（量用量用：一小時應該只有 12 行）
    console.info(`[freeway] TDX 國道即時路況抓取成功：${snap.sections.length} 段`);
    // 歷史存檔（history.ts）：只存這次抓到的那份，排到回應之後寫，不多打 TDX
    const at = Date.now();
    // next dev 在正式站資料夾開時 cwd/data 是正式的，不寫（跟機場延誤記錄器同理）
    if (process.env.NODE_ENV === "production" || process.env.FREEWAY_HISTORY_DIR) setImmediate(() => recordSnapshot(snap, at));
    return snap;
  });
  if (!hit) return null;
  const snapshot = hit.value;
  return { snapshot, rows: joinRows(snapshot, SECTIONS), liveById: new Map(snapshot.sections.map((s) => [s.id, s])), stale: hit.stale, fetchedAt: hit.at };
}

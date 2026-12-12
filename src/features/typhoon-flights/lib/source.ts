import "server-only"; // 抓氣象廳、氣象署（要授權碼）、讀小港看板快取：只在伺服器跑，瀏覽器不連外部 API、授權碼不出伺服器
import { getBoards } from "@/features/airports/lib/airport-board";
import { CWA_TRACKS_URL, CWA_WARNINGS_URL, parseCwaTracks, parseCwaWarnings } from "@/features/typhoon-flights/lib/cwa";
import { fromTargetOnly, JMA_TARGET_URL, jmaSpecUrl, parseSpecifications, parseTargetTc } from "@/features/typhoon-flights/lib/jma";
import type { PageData } from "@/features/typhoon-flights/lib/verdict";
import { dataFile, readJsonFile } from "@/shared/server/data-file";
import { cached, fetchJson } from "@/shared/server/live-cache";

// /tools/typhoon-flights 的資料（2026-12-12）。三個來源、都在伺服器端抓，**最快 3 分鐘一次**（使用者：外部 API 不要太頻繁），
// 全部走 shared/server/live-cache.ts：過期才重抓、同時只抓一次、抓失敗給上一次成功的資料（標 stale）：
//   1. 日本氣象廳 bosai targetTc.json（免金鑰；有颱風時再多抓每個颱風的 specifications.json，最多 6 個）
//   2. 中央氣象署開放資料 W-C0034-005（熱帶氣旋路徑）＋W-C0033-001（各縣市警特報）：授權碼在環境變數 CWA_API_KEY，
//      放 Authorization 標頭（不放網址，錯誤訊息與 log 才不會帶出授權碼）；沒設就是 status "no-key"，畫面寫「台灣警報資料待接」
//   3. 小港看板：features/airports 的 getBoards().khh（同一份 3 分鐘快取，這頁不另外抓機場網站）
// 測試站（scripts/test-server.js 設 TYPHOON_OFFLINE=1）：不連任何外部服務，改讀暫存 data/typhoon-fixture.json（E2E 自己寫）。

export const TYPHOON_TTL_MS = 3 * 60_000;
const OPTS = { failRetryMs: 3 * 60_000 } as const;

async function getJma(): Promise<PageData["jma"]> {
  const c = await cached(
    "typhoon:jma",
    TYPHOON_TTL_MS,
    async () => {
      const list = parseTargetTc(await fetchJson(JMA_TARGET_URL));
      return Promise.all(
        list.slice(0, 6).map(async (t) => {
          try {
            return parseSpecifications(await fetchJson(jmaSpecUrl(t.id)), t);
          } catch {
            return fromTargetOnly(t); // 細節抓不到：至少讓畫面知道氣象廳在追蹤這一個
          }
        }),
      );
    },
    OPTS,
  );
  return c ? { ok: true, at: c.at, stale: c.stale, value: c.value } : { ok: false, at: null, stale: true, value: [] };
}

/** 氣象署 API：授權碼只放標頭；失敗訊息只寫狀態碼（不帶網址，網址雖然沒有金鑰，但保持乾淨） */
async function cwaJson(url: string, key: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Authorization: key, Accept: "application/json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`CWA ${res.status}`);
  return res.json();
}

async function getCwa(key: string | undefined): Promise<PageData["cwa"]> {
  if (!key) return { status: "no-key", at: null, stale: false, typhoons: [], counties: [] };
  const [tracks, warnings] = await Promise.all([
    cached("typhoon:cwa-tracks", TYPHOON_TTL_MS, async () => parseCwaTracks(await cwaJson(CWA_TRACKS_URL, key)), OPTS),
    cached("typhoon:cwa-warnings", TYPHOON_TTL_MS, async () => parseCwaWarnings(await cwaJson(CWA_WARNINGS_URL, key)), OPTS),
  ]);
  // 兩份都要有才算 ok：只有一份就當 failed（寧可寫「暫時讀不到」，不要少一半資料還說「沒有警報」）
  if (!tracks || !warnings) return { status: "failed", at: null, stale: true, typhoons: tracks?.value ?? [], counties: warnings?.value ?? [] };
  return { status: "ok", at: Math.min(tracks.at, warnings.at), stale: tracks.stale || warnings.stale, typhoons: tracks.value, counties: warnings.value };
}

async function getBoard(): Promise<PageData["board"]> {
  const { khh } = await getBoards();
  return khh ? { ok: true, at: khh.at, stale: khh.stale, value: khh.value } : { ok: false, at: null, stale: true, value: [] };
}

const OFFLINE_DEFAULT: Omit<PageData, "now"> = {
  jma: { ok: true, at: null, stale: false, value: [] },
  cwa: { status: "no-key", at: null, stale: false, typhoons: [], counties: [] },
  board: { ok: false, at: null, stale: true, value: [] },
};

export async function getPageData(now = Date.now()): Promise<PageData> {
  if (process.env.TYPHOON_OFFLINE === "1") {
    const fx = readJsonFile<Partial<Omit<PageData, "now">>>(dataFile("TYPHOON_FIXTURE_FILE", "typhoon-fixture.json"));
    return { ...OFFLINE_DEFAULT, ...fx, now };
  }
  const [jma, cwa, board] = await Promise.all([getJma(), getCwa(process.env.CWA_API_KEY?.trim() || undefined), getBoard()]);
  return { now, jma, cwa, board };
}

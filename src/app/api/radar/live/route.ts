import path from "node:path";
import { NextResponse, connection } from "next/server";
import { dataFile, readJsonFile } from "@/shared/server/data-file";
import { AIRLINE_NAMES, TYPE_NAMES, detail, readState } from "@scripts/lib/radar.js";
import { buildFrame, keyMatches, liveDelayMs, readTrack } from "@scripts/lib/radar-live.js";
import { setTimeout as sleep } from "node:timers/promises";
import { getBoards } from "@/features/airports/lib/airport-board";
import { boardIndex, boardRoute, iataFlight } from "@/features/airports/lib/board-match";

// /radar/live（OBS 直播畫面）用的飛機位置。⚠️ 這支是整個站唯一會回座標的 API，所以：
//   - 公開版只回 liveDelayMs()（預設 5 分鐘，RADAR_LIVE_DELAY_MIN）以前的取樣，沒有「現在」的位置
//   - OBS 直播要即時：header x-radar-live-key＝RADAR_LIVE_KEY 才回延遲 0；金鑰錯或沒帶一律回延遲版（不回錯誤，也不透露有金鑰這回事）
//   - id 是每天換一次的雜湊，沒有 ICAO hex／squawk／訊號強度；座標存到小數 4 位
//   - 地圖固定在高雄周邊、不標接收器（畫面端的規則，見 RadarLiveScreen.tsx）
// 規則全文在 scripts/lib/radar-live.js 開頭。
const radarFile = () => dataFile("RADAR_FILE", "radar.json");

// 正在播的背景音樂：scripts/obs-music.js 每 20 秒寫一次 data/now-music.json；超過 3 分鐘沒更新（腳本停了、OBS 沒開）就當作沒在播
const MUSIC_STALE_MS = 3 * 60_000;
function readNowMusic(now: number) {
  const m = readJsonFile<{ title?: string | null; artist?: string | null; updatedAt?: number }>(dataFile("NOW_MUSIC_FILE", "now-music.json"));
  if (!m?.title || typeof m.updatedAt !== "number" || now - m.updatedAt > MUSIC_STALE_MS) return null;
  return { title: String(m.title).slice(0, 80), artist: String(m.artist ?? "").slice(0, 80) };
}

export async function GET(req: Request) {
  await connection(); // 同步讀檔：不加這行 build 時會把當下的內容凍結
  const file = radarFile();
  const dir = path.dirname(file);
  const now = Date.now();
  const delayMs = keyMatches(req.headers.get("x-radar-live-key"), process.env.RADAR_LIVE_KEY) ? 0 : liveDelayMs();
  const frame = buildFrame(readTrack(path.join(dir, "radar-track.json")), readState(path.join(dir, "aircraft-types.json")), { airlines: AIRLINE_NAMES, types: TYPE_NAMES }, now, readState(path.join(dir, "flight-routes.json")), delayMs);
  // adsbdb 查不到航線的（德安航空的離島線 KHH↔七美／望安，呼號兩碼也對不到航空公司名）：用小港時刻表補（features/airports/lib/board-match.ts）。
  // 時刻表是 3 分鐘的記憶體快取；過期要重抓時最多等 0.3 秒，等不到這次就不補（重抓在背景繼續，下一次 5 秒後就有），不拖慢這支 5 秒一次的 API
  const boards = await Promise.race([getBoards().catch(() => null), sleep(300).then(() => null)]);
  const board = boardIndex(boards?.khh?.value);
  if (board.size) {
    for (const x of [...Object.values(frame.info), ...frame.recent] as { f: string; an: string | null; rt?: unknown }[]) {
      if (x.rt && x.an) continue;
      const b = x.f ? board.get(iataFlight(x.f) ?? "") : undefined;
      if (!b) continue;
      x.rt ??= boardRoute(b);
      x.an ??= b.airline || null;
    }
  }
  const d = detail(readState(file), now);
  const stats =
    "daily" in d
      ? { online: Boolean(d.online), today: d.today, week: d.week, lastAircraftAt: d.lastAircraftAt ?? null }
      : { online: false };
  // build：這次部署的 commit。OBS 的瀏覽器來源不會自己刷新，畫面看到 build 變了就自己重新載入（RadarLiveScreen）
  return NextResponse.json({ ...frame, ...stats, music: readNowMusic(now), build: process.env.BUILD_COMMIT_SHA ?? null }, { headers: { "cache-control": "no-store" } });
}

import { NextResponse, connection } from "next/server";
import { dataFile } from "@/lib/data-file";
import { getBoards, upcoming, type Flight } from "@/lib/travel/airport-board";
import { getWeather } from "@/lib/live/weather";
import { getAirQuality } from "@/lib/live/air-quality";
import { getMetarRaw } from "@/lib/live/metar";
import path from "node:path";
import { AIRLINE_NAMES, TYPE_NAMES, airlineOf, readState } from "../../../../../scripts/lib/radar.js";
import { readTrack, todayBest } from "../../../../../scripts/lib/radar-live.js";
import { rareFromState } from "@/lib/live/rare-today";
import { twDate } from "../../../../../scripts/lib/tw-time.js";
import { twClock } from "@/lib/format";

// 直播畫面（/radar/live）「沒有飛機時」輪播的四張卡片用的資料：小港起飛、小港降落、現在天氣（含高雄機場 METAR 電報）、近三天雷達資料。
// 主 API（/api/radar/live，5 秒一次）不放這些：外部資料第一次抓可能要幾秒，不能拖慢它；畫面閒置時才每分鐘來問一次這支。
// 時刻表、天氣、空品都是各自 lib/live 的快取（3～30 分鐘才真的去抓）；任何一項抓不到就是 null，畫面那張卡就略過。
// 福岡不放（使用者：「天氣跟小港機場時刻表，跟福岡不要有關係」）。
const radarFile = () => dataFile("RADAR_FILE", "radar.json");


const rows = (all: Flight[] | undefined, dir: Flight["dir"], nowHm: string) =>
  all
    ? upcoming(all.filter((f) => f.dir === dir), nowHm, 6).map((f) => ({ t: f.sched, changed: f.changed, code: f.code, place: f.place, status: f.status, kind: f.kind, gate: f.gate }))
    : null;

export async function GET() {
  await connection(); // 現在的時刻表、近三天的統計都是即時的
  const now = Date.now();
  const nowHm = twClock(now);
  const [boards, weather, aq, metar] = await Promise.all([
    getBoards().catch(() => null),
    getWeather().catch(() => null),
    getAirQuality().catch(() => null),
    getMetarRaw("RCKH").catch(() => null),
  ]);

  // 近三天（含今天）的雷達統計：只有數字、航空公司
  const state = readState(radarFile());
  const days = [0, 1, 2].map((i) => twDate(now - i * 86400_000)).reverse();
  const perDay = days.map((d) => ({ date: d, unique: state?.days?.[d]?.unique ?? 0, peak: state?.days?.[d]?.peak ?? 0 }));
  const air: Record<string, number> = {};
  for (const d of days) for (const [k, n] of Object.entries((state?.days?.[d]?.airlines ?? {}) as Record<string, number>)) air[k] = (air[k] ?? 0) + n;
  // 三天的機型：把每天的「機型 → 架數」加起來
  const typ: Record<string, number> = {};
  for (const d of days) for (const [k, n] of Object.entries((state?.days?.[d]?.types ?? {}) as Record<string, number>)) typ[k] = (typ[k] ?? 0) + n;
  const last3 = state
    ? {
        unique: perDay.reduce((n, d) => n + d.unique, 0),
        peak: Math.max(...perDay.map((d) => d.peak)),
        days: perDay,
        airlines: Object.entries(air)
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 3)
          .map(([code, n]) => ({ name: (AIRLINE_NAMES as Record<string, string>)[code] || code, n })),
        types: Object.entries(typ)
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 3)
          .map(([code, n]) => ({ name: (TYPE_NAMES as Record<string, string>)[code] || code, n })),
      }
    : null;

  // 「今天」那張卡：今天幾架、每小時最多同時幾架、上一架是誰（只有商用班號；track 的 recent 記錄時就擋過非商用班號）
  const todayDay = state?.days?.[twDate(now)];
  // readTrack 讀不到（檔案剛好在改名、或還沒有雷達資料）回 null：之前直接 .recent 會整支 API 500（2026-11-29 errors.log）
  const dir = path.dirname(radarFile());
  const track = readTrack(path.join(dir, "radar-track.json"));
  const recent = (track?.recent ?? {}) as Record<string, { f: string; t: number }>;
  const lastE = Object.values(recent).sort((a, b) => b.t - a.t)[0];
  const today = todayDay
    ? {
        unique: todayDay.unique ?? 0,
        peak: todayDay.peak ?? 0,
        hours: Array.isArray(todayDay.hourPeak) ? (todayDay.hourPeak as (number | null)[]) : null,
        last: lastE ? { f: lastE.f, an: (AIRLINE_NAMES as Record<string, string>)[airlineOf(lastE.f) ?? ""] ?? null, t: lastE.t } : null,
      }
    : null;

  // 「今天之最」那張卡（2026-12-01）：飛最高、地速最快、航線最遠（scripts/lib/radar-live.js 的 todayBest）＋今天收到的少見機型（機體図鑑標 rare 的）。
  // 只有班號、航空公司、機型、數值、起降機場，沒有位置
  const tb = todayBest(track, readState(path.join(dir, "aircraft-types.json")), { airlines: AIRLINE_NAMES, types: TYPE_NAMES }, readState(path.join(dir, "flight-routes.json")), now);
  const rare = rareFromState(state, now).map((e) => e.name);
  const best = tb || rare.length ? { ...(tb ?? { hi: null, fast: null, far: null }), rare } : null;

  const kh = weather?.value.find((c) => c.id === "kh");
  return NextResponse.json(
    {
      nowHm,
      dep: rows(boards?.khh?.value, "dep", nowHm),
      arr: rows(boards?.khh?.value, "arr", nowHm),
      weather: kh ? { temp: kh.temp, label: kh.label } : null,
      aqi: aq ? { aqi: aq.value.aqi, status: aq.value.status, main: aq.value.main } : null,
      metar: metar ? { raw: metar.raw, at: metar.at } : null,
      last3,
      today,
      best,
    },
    { headers: { "cache-control": "no-store" } },
  );
}

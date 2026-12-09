import { NextResponse, connection } from "next/server";
import { dataFile } from "@/shared/server/data-file";
import { getBoards, upcoming, type Flight } from "@/features/airports/lib/airport-board";
import { getWeather } from "@/features/japan-weather/lib/weather";
import { getAirQuality } from "@/features/now/lib/air-quality";
import { getMetarRaw } from "@/features/metar/lib/metar-live";
import path from "node:path";
import { AIRLINE_NAMES, TYPE_NAMES, airlineOf, flightsOf, readState } from "@scripts/lib/radar.js";
import { passedEntries, readTrack, todayBest } from "@scripts/lib/radar-live.js";
import { rareFromState } from "@/features/radar/lib/rare-today";
import { twDate } from "@scripts/lib/tw-time.js";
import { twClock } from "@/shared/format";
import { boardIndex, iataFlight, radarDone, staleRow, type Seen } from "@/features/airports/lib/board-match";

// 直播畫面（/radar/live）「沒有飛機時」輪播的四張卡片用的資料：小港起飛、小港降落、現在天氣（含高雄機場 METAR 電報）、近三天雷達資料。
// 主 API（/api/radar/live，5 秒一次）不放這些：外部資料第一次抓可能要幾秒，不能拖慢它；畫面閒置時才每分鐘來問一次這支。
// 時刻表、天氣、空品都是各自功能的 live-cache 快取（3～30 分鐘才真的去抓）；任何一項抓不到就是 null，畫面那張卡就略過。
// 福岡不放（使用者：「天氣跟小港機場時刻表，跟福岡不要有關係」）。
const radarFile = () => dataFile("RADAR_FILE", "radar.json");


// seen：今天雷達看到的班次（時刻表班號 → 最後一次看到）。機場網站常晚十幾分鐘才把「準時」改成「已起飛」，
// 過了 1 小時還寫準時的（機場網站沒更新、雷達紀錄也已經擠掉）直接不列（staleRow）。
// 自家雷達已經看到它飛走／落地的，這裡先改掉，並標 radar（畫面上加一個小點）；「下一班起飛」也就不會再顯示它「即將」
const rows = (all: Flight[] | undefined, dir: Flight["dir"], nowHm: string, seen: Map<string, Seen & { hm: string }>, limit = 6) =>
  all
    ? upcoming(all.filter((f) => f.dir === dir && !staleRow(f, nowHm)), nowHm, limit).map((f) => {
        const base = { t: f.sched, changed: f.changed, code: f.code, place: f.place.replaceAll("/", "・"), status: f.status, kind: f.kind, gate: f.gate };
        if (f.kind === "done" || f.kind === "cancelled" || !radarDone({ t: f.changed ?? f.sched, code: f.code }, dir, seen)) return base;
        return { ...base, status: dir === "dep" ? "已起飛" : "已抵達", kind: "done" as const, radar: true };
      })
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
  const recent = (track?.recent ?? {}) as Record<string, Seen>;
  const lastE = passedEntries(track, now)[0]?.[1] as Seen | undefined; // 跟右欄「剛剛經過」同一份清單（有班號、已經不在地圖上）
  // 雷達班號 → 時刻表：今天看到的（同班號留最新一筆）；德安這種 adsbdb 查不到的航空公司名也從時刻表補
  const board = boardIndex(boards?.khh?.value);
  const seen = new Map<string, Seen & { hm: string }>();
  for (const e of Object.values(recent)) {
    const code = twDate(e.t) === twDate(now) ? iataFlight(e.f) : null;
    if (code && (seen.get(code)?.t ?? 0) < e.t) seen.set(code, { ...e, hm: twClock(e.t) });
  }
  const airlineName = (f: string) => (AIRLINE_NAMES as Record<string, string>)[airlineOf(f) ?? ""] ?? board.get(iataFlight(f) ?? "")?.airline ?? null;
  const today = todayDay
    ? {
        unique: todayDay.unique ?? 0, // 今天收到的所有飛機；跟網站 /radar、直播同一個數字（radar.js）
        flights: flightsOf(todayDay), // 其中有航班呼號的
        peak: todayDay.peak ?? 0,
        hours: Array.isArray(todayDay.hourPeak) ? (todayDay.hourPeak as (number | null)[]) : null,
        // 班號用旅客看的兩碼（B78921），跟右欄「剛剛經過」一樣；對不到的才用呼號
        last: lastE ? { f: iataFlight(lastE.f) ?? lastE.f, an: airlineName(lastE.f), t: lastE.t } : null,
      }
    : null;

  // 「今天之最」那張卡（2026-12-01）：飛最高、地速最快、航線最遠（scripts/lib/radar-live.js 的 todayBest）＋今天收到的少見機型（機體図鑑標 rare 的）。
  // 只有班號、航空公司、機型、數值、起降機場，沒有位置
  const tb = todayBest(track, readState(path.join(dir, "aircraft-types.json")), { airlines: AIRLINE_NAMES, types: TYPE_NAMES }, readState(path.join(dir, "flight-routes.json")), now);
  const rare = rareFromState(state, now).map((e) => e.name);
  for (const w of [tb?.hi, tb?.fast, tb?.far]) if (w && !w.an) w.an = airlineName(w.f);
  const best = tb || rare.length ? { ...(tb ?? { hi: null, fast: null, far: null }), rare } : null;

  const kh = weather?.value.find((c) => c.id === "kh");
  return NextResponse.json(
    {
      nowHm,
      // 「今天到現在」卡的下一班起飛／降落：從完整時刻表找（卡片的 6 列下午常常全是剛飛走的，找不到下一班就變成「–」）
      // 時間過了 20 分鐘還寫準時的也跳過（機場網站晚更新、雷達又沒對到的），不然會一直顯示「即將」
      next: Object.fromEntries(
        (["dep", "arr"] as const).map((dir) => [
          dir,
          rows(boards?.khh?.value, dir, nowHm, seen, 60)?.find((r) => r.kind !== "done" && r.kind !== "cancelled" && !staleRow({ ...r, sched: r.t }, nowHm, 20)) ?? null,
        ]),
      ),
      dep: rows(boards?.khh?.value, "dep", nowHm, seen),
      arr: rows(boards?.khh?.value, "arr", nowHm, seen),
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

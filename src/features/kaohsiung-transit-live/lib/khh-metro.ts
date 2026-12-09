// 高雄捷運／環狀輕軌即時到站概況（2026-12-06，/tools/kaohsiung-transit-live）：純函式。
// 資料：TDX /v2/Rail/Metro/LiveBoard/KRTC（捷運）與 /KLRT（輕軌）。每筆＝一站、一個方向的「下一班車幾分鐘後到」，同一站同方向可能有 2 筆（下一班與再下一班）。
// 額度只夠 5 分鐘抓一次，所以這裡只做「概況」：現在各線有沒有車、大概多久一班、哪站馬上有車，不做逐秒倒數。
// 站號直接對 features/mrt/lib/data.ts 的高捷資料（StationID 就是 R10、O5、C21A 這種），月台型式也從那裡取，不另抄一份。
import { ALL_STATIONS, lineOf, parseCode, type KrtcStation, type SystemId } from "@/features/mrt/lib/data";

export type MetroDirRow = { dir: string; /** 接下來幾班車的分鐘數（小到大） */ mins: number[] };
export type MetroStationRow = { code: string; zh: string; en: string; system: SystemId; line: string; platform: string | null; dirs: MetroDirRow[] };
export type MetroSnapshot = { stations: MetroStationRow[]; updatedAt: number };

const sysOf = (code: string): SystemId => (code.startsWith("C") ? "klrt" : "krtc");
/** 紅線（岡山延伸）、橘線（大寮延伸）都併回主線名稱 */
const lineName = (system: SystemId, code: string) => (lineOf(system, code)?.zh ?? "").replace(/（.*）$/, "");
const STATION_BY_CODE = new Map<string, KrtcStation>();
for (const s of ALL_STATIONS) if (s.system !== "trtc") for (const c of s.codes) STATION_BY_CODE.set(c, s as KrtcStation);

/** 線的順序：紅線、橘線、其他（環狀輕軌） */
const lineRank = (s: { line: string }) => (s.line === "紅線" ? 0 : s.line === "橘線" ? 1 : 2);

/** 站序：主線在前、延伸段（RK、OT）在後，再依站號數字、字尾（R4 < R4A < R5） */
function order(code: string) {
  const p = parseCode(code);
  return { ext: p && (p.prefix === "RK" || p.prefix === "OT") ? 1 : 0, n: p?.n ?? 0, suffix: p?.suffix ?? "" };
}

/** TDX LiveBoard 原始回應 → 每站每方向的分鐘數。EstimateTime 不是數字、小於 0 的丟掉；對不到高捷站號的站也留著（用 API 給的站名），不吞資料 */
export function parseLiveBoard(raw: unknown, now = Date.now()): MetroSnapshot {
  const byCode = new Map<string, MetroStationRow>();
  let updatedAt = 0;
  if (Array.isArray(raw)) {
    for (const r of raw as Record<string, unknown>[]) {
      if (!r || typeof r !== "object" || typeof r.StationID !== "string") continue;
      const code = r.StationID;
      const name = (r.StationName ?? {}) as { Zh_tw?: unknown; En?: unknown };
      const known = STATION_BY_CODE.get(code);
      const system = known?.system ?? sysOf(code);
      let st = byCode.get(code);
      if (!st) {
        st = { code, zh: known?.zh ?? (typeof name.Zh_tw === "string" ? name.Zh_tw : code), en: known?.en ?? (typeof name.En === "string" ? name.En : ""), system, line: lineName(system, code), platform: known?.platform ?? null, dirs: [] };
        byCode.set(code, st);
      }
      const t = typeof r.UpdateTime === "string" ? Date.parse(r.UpdateTime) : NaN;
      if (Number.isFinite(t) && t > updatedAt) updatedAt = t;
      const min = r.EstimateTime;
      if (typeof min !== "number" || !Number.isFinite(min) || min < 0) continue;
      const dir = typeof r.TripHeadSign === "string" && r.TripHeadSign ? r.TripHeadSign : "—";
      let d = st.dirs.find((x) => x.dir === dir);
      if (!d) {
        d = { dir, mins: [] };
        st.dirs.push(d);
      }
      d.mins.push(min);
    }
  }
  const stations = [...byCode.values()].toSorted((a, b) => {
    const x = order(a.code);
    const y = order(b.code);
    return lineRank(a) - lineRank(b) || x.ext - y.ext || x.n - y.n || x.suffix.localeCompare(y.suffix);
  });
  for (const s of stations) {
    for (const d of s.dirs) d.mins.sort((a, b) => a - b);
    s.dirs.sort((a, b) => (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0)); // 用字碼順序，不受 ICU 語系影響（順序固定才好測）
  }
  return { stations, updatedAt: updatedAt || now };
}

export type LineOverview = { line: string; system: SystemId; stationCount: number; soon: number; soonest: number | null };
export const SOON_MIN = 5;

/** 每條線的概況。soon＝「有車在 SOON_MIN 分鐘內進站」的站數。
 * 不算班距：來源每站每方向通常只給「下一班」一筆（只有終點站才有兩班），用兩班的差估班距會是亂猜（2026-12-06 實測），所以不寫。 */
export function lineOverviews(snap: MetroSnapshot): LineOverview[] {
  const out = new Map<string, LineOverview>();
  for (const s of snap.stations) {
    const key = `${s.system}:${s.line}`;
    let o = out.get(key);
    if (!o) {
      o = { line: s.line, system: s.system, stationCount: 0, soon: 0, soonest: null };
      out.set(key, o);
    }
    o.stationCount++;
    const first = s.dirs.flatMap((d) => d.mins.slice(0, 1));
    if (first.some((m) => m <= SOON_MIN)) o.soon++;
    for (const m of first) o.soonest = o.soonest === null ? m : Math.min(o.soonest, m);
  }
  return [...out.values()];
}

/** 一句話：各線有幾站 5 分鐘內有車進站；沒資料（收班或讀不到）就直說 */
export function metroHeadline(o: LineOverview[]): string {
  if (o.length === 0) return "現在讀不到高雄捷運的到站資料，可能已經收班。";
  return `${o.map((l) => `${l.line} ${l.soon}／${l.stationCount} 站有車在 ${SOON_MIN} 分鐘內進站`).join("；")}。`;
}

/** 「更新於 HH:MM，約 N 分鐘前」用的分鐘數（不會是負的） */
export const minutesAgo = (updatedAt: number, now: number) => Math.max(0, Math.round((now - updatedAt) / 60_000));

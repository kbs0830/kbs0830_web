import type { Flight } from "@/features/airports/lib/airport-board";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { twDate } from "@scripts/lib/tw-time.js";

// 高雄小港機場航班動態頁 /airports/khh（流量待辦，2026-12-01）的計算：全部是純函式，資料來源跟 /airports 同一份
// （features/airports/lib/airport-board.ts 的 getBoards().khh，3 分鐘快取）＋延誤記錄器累積的 data/airport-delays.json。
// 不另外抓機場網站。時間都是台灣時間 HH:MM；看板只有「今天」，不處理跨午夜。

const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const valid = (hm: string) => /^\d{2}:\d{2}$/.test(hm);
/** 這班「實際上」幾點：有預計／實際時間就用它，沒有就用表定 */
const effective = (f: Flight) => toMin(f.changed ?? f.sched);
const bySched = (a: Flight, b: Flight) => toMin(a.sched) - toMin(b.sched) || a.code.localeCompare(b.code);

export interface Soon {
  /** hour：接下來一小時內有班機；later：一小時內沒有，列之後最近的幾班；none：今天這個方向都結束了 */
  mode: "hour" | "later" | "none";
  flights: Flight[];
}

/**
 * 首屏的「接下來一小時」：還沒結束、而且（預計）時間在現在前 30 分鐘到後 60 分鐘之間的班機；
 * 登機中、延誤中的不管時間都列（延誤到看板還沒更新的，不能因為表定過了就消失）；剛取消的也列，取消要看得到。
 * 一小時內沒有就退回「之後最近的 later 班」，首屏不要空白。
 */
export function nextHour(flights: Flight[], nowHm: string, dir: Flight["dir"], { windowMin = 60, max = 12, later = 5 } = {}): Soon {
  const now = toMin(nowHm);
  const mine = flights.filter((f) => f.dir === dir && valid(f.sched));
  const hour = mine
    .filter((f) => {
      if (f.kind === "done") return false;
      const t = effective(f);
      if (t > now + windowMin) return false;
      if (f.kind === "cancelled") return toMin(f.sched) >= now - 30;
      return t >= now - 30 || f.kind === "active" || f.kind === "delayed";
    })
    .sort(bySched)
    .slice(0, max);
  if (hour.length) return { mode: "hour", flights: hour };
  const rest = mine
    .filter((f) => f.kind !== "done" && f.kind !== "cancelled" && effective(f) > now)
    .sort(bySched)
    .slice(0, later);
  return rest.length ? { mode: "later", flights: rest } : { mode: "none", flights: [] };
}

export interface DaySummary {
  dep: number;
  arr: number;
  intl: number;
  dom: number;
  delayed: number;
  cancelled: number;
  /** 今天第一班出發、最後一班出發（表定） */
  firstDep: Flight | null;
  lastDep: Flight | null;
}

export function daySummary(flights: Flight[]): DaySummary {
  const deps = flights.filter((f) => f.dir === "dep" && valid(f.sched)).sort(bySched);
  return {
    dep: flights.filter((f) => f.dir === "dep").length,
    arr: flights.filter((f) => f.dir === "arr").length,
    intl: flights.filter((f) => f.intl).length,
    dom: flights.filter((f) => !f.intl).length,
    delayed: flights.filter((f) => f.kind === "delayed").length,
    cancelled: flights.filter((f) => f.kind === "cancelled").length,
    firstDep: deps[0] ?? null,
    lastDep: deps.at(-1) ?? null,
  };
}

/** 今天每小時幾班（依表定時間，0～23 點），出發、抵達分開 */
export function hourly(flights: Flight[]): { hour: number; dep: number; arr: number }[] {
  const rows = Array.from({ length: 24 }, (_, hour) => ({ hour, dep: 0, arr: 0 }));
  for (const f of flights) {
    if (!valid(f.sched)) continue;
    rows[Number(f.sched.slice(0, 2))][f.dir]++;
  }
  return rows;
}

export interface RouteRow {
  place: string;
  /** 每天平均出發幾班（一位小數） */
  perDay: number;
  intl: boolean | null;
}

/**
 * 常飛航點：延誤記錄器存的近 days 天「已過完」的日子（不含今天，今天還沒飛完會把平均拉低），每個目的地平均每天出發幾班。
 * 記錄器沒資料（剛上線、測試環境）就退回今天的看板，basis 標 "today"。
 * 國內／國際：記錄器沒存，用今天看板上同名航點的標記補；今天沒飛的航點是 null。
 */
export function routeStats(store: DelayStore | null, today: Flight[], now: number, { days = 7, top = 12 } = {}) {
  const intlOf = new Map(today.map((f) => [f.place, f.intl]));
  const todayDate = twDate(now);
  const from = twDate(now - days * 86400_000);
  const dates = Object.keys(store?.days ?? {}).filter((d) => d >= from && d < todayDate);
  const count = new Map<string, number>();
  let basis: { kind: "days"; days: number } | { kind: "today" };
  if (dates.length) {
    for (const d of dates) {
      for (const e of Object.values(store!.days[d])) if (e.dir === "dep" && e.place) count.set(e.place, (count.get(e.place) ?? 0) + 1);
    }
    basis = { kind: "days", days: dates.length };
  } else {
    for (const f of today) if (f.dir === "dep" && f.place) count.set(f.place, (count.get(f.place) ?? 0) + 1);
    basis = { kind: "today" };
  }
  const n = basis.kind === "days" ? basis.days : 1;
  const rows: RouteRow[] = [...count]
    .map(([place, c]) => ({ place, perDay: Math.round((c / n) * 10) / 10, intl: intlOf.get(place) ?? null }))
    .sort((a, b) => b.perDay - a.perDay || a.place.localeCompare(b.place, "zh-Hant"))
    .slice(0, top);
  return { basis, rows, places: count.size };
}

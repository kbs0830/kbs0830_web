// 國道即時路況的純函式（2026-12-06，/tools/freeway）：解析 TDX 回應、路段排行、壅塞條、城市間行車時間。
// 沒有 server-only、沒有網路：單元測試直接跑，client 元件也能 import 型別與 sortRows。
//
// 資料來源兩份：
//   靜態 sections.json（scripts/build-freeway-sections.mjs 從 /v2/Road/Traffic/Section/Freeway 產生；路段名稱、起訖、里程、長度、速限）
//   即時 /v2/Road/Traffic/Live/Freeway（每段 TravelTime 秒、TravelSpeed km/h、CongestionLevel 1～5；-1 是沒資料）
// 壅塞等級（2026-12-06 實測各等級的時速範圍）：1＝80 以上、2＝60～79、3＝40～59、4＝25～39、5＝15 以下。4、5 算「壅塞」。
// 「算不出來就不要硬算」：城市間時間要求中間每一段都有有效即時資料、里程連續，缺一段整條回 null。

export interface Section {
  id: string;
  road: string;
  /** S 南下／N 北上／E 東向／W 西向 */
  dir: string;
  /** 里程（公里），一律 lo＜hi（北上、西向在原始資料是遞減的） */
  lo: number;
  hi: number;
  len: number;
  from: string;
  to: string;
  limit: number | null;
}

export type Level = 1 | 2 | 3 | 4 | 5;

export interface LiveSection {
  id: string;
  /** 通過這段要幾秒 */
  timeSec: number;
  /** 公里／小時 */
  speed: number;
  level: Level;
}

export interface Snapshot {
  /** 來源資料時間（ms）；回應沒給就是抓取時間 */
  updatedAt: number;
  sections: LiveSection[];
}

/** 靜態路段＋即時資料接在一起 */
export interface Row extends LiveSection {
  road: string;
  dir: string;
  lo: number;
  hi: number;
  len: number;
  from: string;
  to: string;
  limit: number | null;
}

/** 時速低於 40 的壅塞等級（TDX 4、5） */
export const CONGESTED_FROM: Level = 4;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * 解析 /v2/Road/Traffic/Live/Freeway 的回應。整份壞掉（不是物件、沒有 LiveTraffics、一筆有效的都沒有）丟例外——
 * 不要回空資料：tdxCached 會把成功的結果存起來，空的會把上一次的好資料蓋掉。
 * 單筆缺欄位、速度≤0、等級不在 1～5（-1＝無資料）的跳過。
 */
export function parseLive(raw: unknown, fetchedAt = Date.now()): Snapshot {
  const list = (raw as { LiveTraffics?: unknown } | null)?.LiveTraffics;
  if (!Array.isArray(list)) throw new Error("國道即時資料格式不對：沒有 LiveTraffics");
  const sections: LiveSection[] = [];
  for (const it of list as Record<string, unknown>[]) {
    if (!it || typeof it !== "object") continue;
    const id = typeof it.SectionID === "string" ? it.SectionID : null;
    const timeSec = num(it.TravelTime);
    const speed = num(it.TravelSpeed);
    const level = num(it.CongestionLevel);
    if (!id || timeSec === null || timeSec <= 0 || speed === null || speed <= 0 || level === null || !Number.isInteger(level) || level < 1 || level > 5) continue;
    sections.push({ id, timeSec, speed, level: level as Level });
  }
  if (sections.length === 0) throw new Error("國道即時資料沒有任何有效路段");
  const meta = raw as { SrcUpdateTime?: unknown; UpdateTime?: unknown };
  const ts = Date.parse(String(meta.SrcUpdateTime ?? meta.UpdateTime ?? ""));
  return { updatedAt: Number.isFinite(ts) ? ts : fetchedAt, sections };
}

export function joinRows(snap: Snapshot, statics: readonly Section[]): Row[] {
  const byId = new Map(statics.map((s) => [s.id, s]));
  return snap.sections.flatMap((l) => {
    const s = byId.get(l.id);
    return s ? [{ ...l, road: s.road, dir: s.dir, lo: s.lo, hi: s.hi, len: s.len, from: s.from, to: s.to, limit: s.limit }] : [];
  });
}

const DIR_ZH: Record<string, string> = { S: "南下", N: "北上", E: "東向", W: "西向" };

/** "國道1號" → "國1"、"國道1號汐止五股高架道路" → "國1 汐止五股高架"、"臺76線" 照舊 */
export function roadShort(road: string): string {
  const m = /^國道(\d+甲?)號(.*?)(?:道路)?$/.exec(road);
  return m ? `國${m[1]}${m[2] ? ` ${m[2]}` : ""}` : road;
}

export const dirLabel = (dir: string) => DIR_ZH[dir] ?? dir;

/** "國1 南下" */
export const roadDirLabel = (road: string, dir: string) => `${roadShort(road)} ${dirLabel(dir)}`;

export const isCongested = (r: Pick<Row, "level">) => r.level >= CONGESTED_FROM;

export type SortKey = "speed" | "time";

/** 排行排序：speed＝時速（asc 慢→快）；time＝通過這段要幾秒。同值依 id，結果穩定 */
export function sortRows<T extends Pick<Row, "id" | "speed" | "timeSec">>(rows: readonly T[], key: SortKey, dir: "asc" | "desc"): T[] {
  const v = (r: T) => (key === "speed" ? r.speed : r.timeSec);
  const sign = dir === "asc" ? 1 : -1;
  return rows.toSorted((a, b) => sign * (v(a) - v(b)) || (a.id < b.id ? -1 : 1));
}

export interface Headline {
  /** 壅塞段數（等級 4、5） */
  congested: number;
  total: number;
  /** 全國時速最低的一段；完全沒資料是 null */
  worst: Row | null;
}

export function headline(rows: readonly Row[]): Headline {
  const worst = sortRows(rows, "speed", "asc")[0] ?? null;
  return { congested: rows.filter(isCongested).length, total: rows.length, worst };
}

// ---------------------------------------------------------------- 壅塞條

export interface BarSeg {
  id: string;
  len: number;
  /** null＝這段沒有即時資料 */
  level: Level | null;
  speed: number | null;
  /** 起訖交流道 */
  name: string;
}

export interface BarTick {
  name: string;
  /** 0～100，離左端（北端）的百分比 */
  pos: number;
}

export interface CorridorBar {
  road: string;
  dir: string;
  label: string;
  segs: BarSeg[];
  ticks: BarTick[];
  /** 這條裡壅塞（等級 4、5）的段數 */
  congested: number;
}

/** 壅塞條上的地標（國 1：以交流道名稱找里程，找不到就不畫那個標） */
export const BAR_LANDMARKS: Record<string, string[]> = {
  國道1號: ["台北", "新竹", "台中", "嘉義", "高雄"],
  國道3號: ["中和", "新竹系統", "快官系統", "斗六", "田寮"],
};

const EPS = 0.06;

/** 交流道名稱 → 里程（取 S 方向，名稱剛好出現在一段的終點或起點；不唯一就不猜） */
export function landmarkKm(statics: readonly Section[], road: string, name: string): number | null {
  const south = statics.filter((s) => s.road === road && s.dir === "S");
  const hits = new Set<number>();
  for (const s of south) {
    if (s.to === name) hits.add(s.hi);
    if (s.from === name) hits.add(s.lo);
  }
  const arr = [...hits];
  return arr.length === 1 ? arr[0] : null;
}

/** 一條路一個方向，依里程由北到南（左→右）排的壅塞條；沒有即時資料的段 level＝null */
export function corridorBar(statics: readonly Section[], live: ReadonlyMap<string, LiveSection>, road: string, dir: string): CorridorBar | null {
  const secs = statics.filter((s) => s.road === road && s.dir === dir).toSorted((a, b) => a.lo - b.lo);
  if (secs.length === 0) return null;
  const total = secs.reduce((a, s) => a + s.len, 0);
  const segs: BarSeg[] = secs.map((s) => {
    const l = live.get(s.id);
    return { id: s.id, len: s.len, level: l?.level ?? null, speed: l?.speed ?? null, name: `${s.from}→${s.to}` };
  });
  // 地標位置：累積長度（不是里程差，路中間若有缺口，條上的比例仍跟畫出來的寬度一致）
  const ticks: BarTick[] = [];
  for (const name of BAR_LANDMARKS[road] ?? []) {
    const km = landmarkKm(statics, road, name);
    if (km === null) continue;
    let acc = 0;
    for (const s of secs) {
      if (s.hi <= km + EPS) acc += s.len;
      else if (s.lo < km) acc += s.len * ((km - s.lo) / (s.hi - s.lo));
    }
    ticks.push({ name, pos: Math.round((acc / total) * 1000) / 10 });
  }
  return { road, dir, label: roadDirLabel(road, dir), segs, ticks, congested: segs.filter((g) => g.level !== null && g.level >= CONGESTED_FROM).length };
}

// ---------------------------------------------------------------- 城市間行車時間

/** 國 1 上的城市，由北到南 */
export const CITIES = ["台北", "新竹", "台中", "嘉義", "高雄"] as const;
export type City = (typeof CITIES)[number];

/** 要顯示的組合（北→南；南下、北上各算一次） */
export const CITY_PAIRS: [City, City][] = [
  ["台北", "新竹"],
  ["台北", "台中"],
  ["台北", "嘉義"],
  ["台北", "高雄"],
  ["台中", "高雄"],
];

export interface RouteTime {
  from: City;
  to: City;
  dir: "S" | "N";
  km: number;
  /** 現在的行車時間（秒），把中間每一段的即時旅行時間加起來 */
  nowSec: number;
  /** 全程照速限開的時間（秒）；任何一段沒有速限就是 null */
  limitSec: number | null;
  /** 平均時速 */
  avgSpeed: number;
}

/**
 * 一條路一個方向、里程 a～b 之間的行車時間。要求：
 *  - 這段範圍的路段由 a 連到 b（相鄰相接，容差 60 公尺），否則 null
 *  - 每一段都有有效即時資料，否則 null（缺一段就不報，不拿別段估）
 */
export function sumRoute(statics: readonly Section[], live: ReadonlyMap<string, LiveSection>, road: string, dir: string, a: number, b: number) {
  if (!(b > a)) return null;
  const secs = statics.filter((s) => s.road === road && s.dir === dir && s.lo >= a - EPS && s.hi <= b + EPS).toSorted((x, y) => x.lo - y.lo);
  if (secs.length === 0 || Math.abs(secs[0].lo - a) > EPS || Math.abs(secs.at(-1)!.hi - b) > EPS) return null;
  let nowSec = 0;
  let limitSec: number | null = 0;
  let km = 0;
  for (const [i, s] of secs.entries()) {
    if (i > 0 && Math.abs(s.lo - secs[i - 1].hi) > EPS) return null;
    const l = live.get(s.id);
    if (!l) return null;
    nowSec += l.timeSec;
    km += s.len;
    limitSec = limitSec !== null && s.limit && s.limit > 0 ? limitSec + (s.len / s.limit) * 3600 : null;
  }
  return { km, nowSec, limitSec, avgSpeed: nowSec > 0 ? (km / nowSec) * 3600 : 0 };
}

/** 國 1 城市之間（南下、北上各一筆）；某個城市找不到里程、或中間缺資料的組合不出現 */
export function cityTimes(statics: readonly Section[], live: ReadonlyMap<string, LiveSection>, road = "國道1號"): RouteTime[] {
  const out: RouteTime[] = [];
  for (const [from, to] of CITY_PAIRS) {
    const a = landmarkKm(statics, road, from);
    const b = landmarkKm(statics, road, to);
    if (a === null || b === null) continue;
    for (const dir of ["S", "N"] as const) {
      const r = sumRoute(statics, live, road, dir, Math.min(a, b), Math.max(a, b));
      if (r) out.push({ from, to, dir, km: r.km, nowSec: r.nowSec, limitSec: r.limitSec, avgSpeed: r.avgSpeed });
    }
  }
  return out;
}

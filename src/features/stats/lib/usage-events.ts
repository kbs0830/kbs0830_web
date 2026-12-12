import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile, readJsonFile, readJsonForRewrite, writeJsonFile } from "@/shared/server/data-file";
import { twDate } from "@scripts/lib/tw-time.js";
import { BROWSERS, DWELL_EDGES, KEEP_DAYS, MAX_BATCH, MSG_MAX, SCROLL_STEPS } from "@/features/stats/lib/usage-shared";

// 匿名使用數據的驗證與儲存（2026-12-04，api/events 用）。
// 只存「每天、每個 key 一個數字」，不存 IP、User-Agent 原字串、時間戳（錯誤只留「最近一次」）、任何識別碼。
// 檔案：data/usage-events/<台灣日期>.json，每天一個，只留 90 天（建新的一天時順便刪舊的）。
//   scroll：{ "/blog/xxx|50": 次數 }　click：{ "/tools|fav-tool": 次數 }　dwell：{ "/now|2": 次數 }（2＝30 秒～2 分）
//   route：{ "/thsr/seats|台北|左營": 次數 }　err：{ "檔名:行號|訊息": { n, last, pages, br } }
// 同步「讀→改→寫」（見 shared/server/data-file.ts）；每個類別每天有 key 數量上限，亂送的請求灌不爆檔案。

export type ErrEntry = { n: number; last: number; pages: Record<string, number>; br: Record<string, number> };
export type DayStore = {
  scroll: Record<string, number>;
  click: Record<string, number>;
  dwell: Record<string, number>;
  route: Record<string, number>;
  err: Record<string, ErrEntry>;
};

const dir = () => dataFile("USAGE_EVENTS_DIR", "usage-events");
const dayFile = (day: string) => path.join(dir(), `${day}.json`);
const emptyDay = (): DayStore => ({ scroll: {}, click: {}, dwell: {}, route: {}, err: {} });

/** 每天每類最多幾個不同的 key（已經有的 key 照樣能加次數） */
export const KEY_CAP: Record<keyof DayStore, number> = { scroll: 4000, click: 1500, dwell: 4000, route: 1500, err: 300 };
const ERR_PAGES_CAP = 12;

// ── 驗證（白名單） ─────────────────────────────────────────────

/** 只收網站自己的路由形狀：英數與連字號、最多 4 層（最後一層可以是字面的 slug）；後台、API、內部路徑不收 */
const PATH_RE = /^\/(?:[a-z0-9-]{1,60}(?:\/[a-z0-9-]{1,60}){0,3})?$/;
const BLOCKED_ROOTS = new Set(["admin", "api", "_next", "go", "login", "demo"]);
export function validPath(p: unknown): p is string {
  if (typeof p !== "string" || p.length > 200 || !PATH_RE.test(p)) return false;
  return !BLOCKED_ROOTS.has(p.split("/")[1]);
}

const CLICK_RE = /^[a-z0-9][a-z0-9._:-]{0,39}$/;
// 站名：字母數字（含中日文）、空格、少數標點；沒有 | 與控制字元（| 是 key 的分隔符）
const STATION_RE = /^[\p{L}\p{N}][\p{L}\p{N} ·\-()（）./]{0,23}$/u;
const WHERE_RE = /^[\w./@~-]{1,100}(?::\d{1,6})?$/;

export type UsageEvent =
  | { t: "s"; p: string; step: number }
  | { t: "c"; p: string; name: string }
  | { t: "x"; p: string; msg: string; where: string; br: string }
  | { t: "d"; p: string; bucket: number }
  | { t: "r"; p: string; from: string; to: string };

/** 驗一筆事件；不合格回 null（整批不拒絕，只丟掉壞的那筆） */
export function parseEvent(raw: unknown): UsageEvent | null {
  if (!Array.isArray(raw) || raw.length < 3 || raw.length > 5) return null;
  const [t, p, a, b, c] = raw as unknown[];
  if (!validPath(p)) return null;
  switch (t) {
    case "s":
      return typeof a === "number" && (SCROLL_STEPS as readonly number[]).includes(a) && raw.length === 3 ? { t, p, step: a } : null;
    case "c":
      return typeof a === "string" && CLICK_RE.test(a) && raw.length === 3 ? { t, p, name: a } : null;
    case "d":
      return typeof a === "number" && Number.isInteger(a) && a >= 0 && a <= DWELL_EDGES.length && raw.length === 3 ? { t, p, bucket: a } : null;
    case "r":
      return typeof a === "string" && typeof b === "string" && raw.length === 4 && a !== b && STATION_RE.test(a) && STATION_RE.test(b) ? { t, p, from: a, to: b } : null;
    case "x": {
      if (raw.length !== 5 || typeof a !== "string" || typeof b !== "string" || typeof c !== "string") return null;
      // 訊息：去掉控制字元與 |、網址的 ? 與 # 後面，最多 120 字（前端已經做過一次，這裡不信任前端）
      const msg = a
        .replace(/[\u0000-\u001f\u007f|]/g, " ")
        .replace(/(https?:\/\/[^\s?#)'"]*)[?#][^\s)'"]*/g, "$1")
        .trim()
        .slice(0, MSG_MAX);
      if (!msg) return null;
      if (b && !WHERE_RE.test(b)) return null;
      if (!(BROWSERS as readonly string[]).includes(c)) return null;
      return { t, p, msg, where: b, br: c };
    }
    default:
      return null;
  }
}

/** 整個 body 的事件陣列：不是 { e: [...] } 或超過一批上限回 null；壞的事件丟掉、好的留下 */
export function parseBatch(body: unknown): UsageEvent[] | null {
  const e = (body as { e?: unknown } | null)?.e;
  if (!Array.isArray(e) || e.length === 0 || e.length > MAX_BATCH + 10) return null;
  return e.flatMap((x) => parseEvent(x) ?? []);
}

// ── 寫入 ─────────────────────────────────────────────────────

function bump(map: Record<string, number>, key: string, cap: number) {
  if (key in map) map[key]++;
  else if (Object.keys(map).length < cap) map[key] = 1;
}

/** 把一批（已驗證的）事件加進今天的檔案；回傳實際寫入的筆數 */
export function recordEvents(events: UsageEvent[], now = Date.now()): number {
  if (events.length === 0) return 0;
  const day = twDate(now);
  const file = dayFile(day);
  const cur = readJsonForRewrite<DayStore>(file); // 壞檔不能當成沒有再覆寫
  if (cur.skip) return 0;
  const existing = cur.value;
  const store: DayStore = { ...emptyDay(), ...existing };
  for (const ev of events) {
    switch (ev.t) {
      case "s":
        bump(store.scroll, `${ev.p}|${ev.step}`, KEY_CAP.scroll);
        break;
      case "c":
        bump(store.click, `${ev.p}|${ev.name}`, KEY_CAP.click);
        break;
      case "d":
        bump(store.dwell, `${ev.p}|${ev.bucket}`, KEY_CAP.dwell);
        break;
      case "r":
        bump(store.route, `${ev.p}|${ev.from}|${ev.to}`, KEY_CAP.route);
        break;
      case "x": {
        const key = `${ev.where}|${ev.msg}`;
        let e = store.err[key];
        if (!e) {
          if (Object.keys(store.err).length >= KEY_CAP.err) break;
          e = store.err[key] = { n: 0, last: 0, pages: {}, br: {} };
        }
        e.n++;
        e.last = now;
        if (ev.p in e.pages || Object.keys(e.pages).length < ERR_PAGES_CAP) e.pages[ev.p] = (e.pages[ev.p] ?? 0) + 1;
        e.br[ev.br] = (e.br[ev.br] ?? 0) + 1;
        break;
      }
    }
  }
  writeJsonFile(file, store, { atomic: true });
  if (!existing) pruneOld(day);
  return events.length;
}

/** 刪掉超過 KEEP_DAYS 天的檔案（只在建立新的一天時跑一次） */
export function pruneOld(today: string) {
  try {
    const oldest = dayList(today, KEEP_DAYS).at(-1)!; // 只刪比這天更舊的（比今天新的檔案不碰）
    for (const f of fs.readdirSync(dir())) {
      if (/^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) < oldest) fs.rmSync(path.join(dir(), f), { force: true });
    }
  } catch {}
}

/** 從 today 往前 n 天的台灣日期（含 today） */
export function dayList(today: string, n: number): string[] {
  const t = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(t - i * 86_400_000).toISOString().slice(0, 10));
}

// ── 彙總（給 /admin/usage） ───────────────────────────────────

export type Funnel = { path: string; views: number; steps: [number, number, number, number] };
export type ClickRow = { path: string; name: string; n: number };
export type ErrorRow = { msg: string; where: string; n: number; last: number; pages: [string, number][]; browsers: [string, number][] };
export type DwellRow = { path: string; buckets: [number, number, number, number, number]; total: number };
export type RouteRow = { page: string; from: string; to: string; n: number };
export type UsageSummary = { days: number; withData: number; funnel: Funnel[]; clicks: ClickRow[]; errors: ErrorRow[]; dwell: DwellRow[]; routes: RouteRow[] };

const sortEntries = (m: Map<string, number> | Record<string, number>) =>
  [...(m instanceof Map ? m.entries() : Object.entries(m))].sort((a, b) => b[1] - a[1]);

/** 把好幾天的檔案合起來。每個清單只留前 limit 筆（多到少），畫面上要升冪就在前端翻轉這份 */
export function summarize(stores: DayStore[], limit = 100): UsageSummary {
  const scroll = new Map<string, number>();
  const click = new Map<string, number>();
  const dwell = new Map<string, number>();
  const route = new Map<string, number>();
  const err = new Map<string, ErrEntry>();
  const add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  for (const s of stores) {
    for (const [k, n] of Object.entries(s.scroll ?? {})) add(scroll, k, n);
    for (const [k, n] of Object.entries(s.click ?? {})) add(click, k, n);
    for (const [k, n] of Object.entries(s.dwell ?? {})) add(dwell, k, n);
    for (const [k, n] of Object.entries(s.route ?? {})) add(route, k, n);
    for (const [k, e] of Object.entries(s.err ?? {})) {
      const t = err.get(k) ?? { n: 0, last: 0, pages: {}, br: {} };
      t.n += e.n;
      t.last = Math.max(t.last, e.last);
      for (const [p, n] of Object.entries(e.pages)) t.pages[p] = (t.pages[p] ?? 0) + n;
      for (const [b, n] of Object.entries(e.br)) t.br[b] = (t.br[b] ?? 0) + n;
      err.set(k, t);
    }
  }

  // 停留時間：每頁 5 個區間；頁面瀏覽數＝停留事件總數（每次瀏覽結束時送一筆），當作捲動漏斗的分母
  const dwellRows = new Map<string, DwellRow["buckets"]>();
  for (const [k, n] of dwell) {
    const [p, b] = k.split("|");
    const row = dwellRows.get(p) ?? [0, 0, 0, 0, 0];
    row[Number(b)] += n;
    dwellRows.set(p, row);
  }
  const views = (p: string) => (dwellRows.get(p) ?? []).reduce((a, b) => a + b, 0);

  const stepRows = new Map<string, Funnel["steps"]>();
  for (const [k, n] of scroll) {
    const [p, st] = k.split("|");
    const row = stepRows.get(p) ?? [0, 0, 0, 0];
    row[SCROLL_STEPS.indexOf(Number(st) as 25)] += n;
    stepRows.set(p, row);
  }
  const funnel = [...stepRows]
    // 分母至少要是到過 25% 的次數（舊資料或停留事件沒送到時，比例不要超過 100%）
    .map(([p, steps]) => ({ path: p, views: Math.max(views(p), steps[0]), steps }))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);

  return {
    days: stores.length,
    withData: stores.filter((s) => Object.values(s).some((v) => Object.keys(v ?? {}).length > 0)).length,
    funnel,
    clicks: sortEntries(click)
      .slice(0, limit)
      .map(([k, n]) => {
        const i = k.lastIndexOf("|");
        return { path: k.slice(0, i), name: k.slice(i + 1), n };
      }),
    errors: [...err]
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, limit)
      .map(([k, e]) => {
        const i = k.indexOf("|");
        return { where: k.slice(0, i), msg: k.slice(i + 1), n: e.n, last: e.last, pages: sortEntries(e.pages), browsers: sortEntries(e.br) };
      }),
    dwell: [...dwellRows]
      .map(([p, buckets]) => ({ path: p, buckets, total: buckets.reduce((a, b) => a + b, 0) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, limit),
    routes: sortEntries(route)
      .slice(0, limit)
      .map(([k, n]) => {
        const [page, from, to] = k.split("|");
        return { page, from, to, n };
      }),
  };
}

/** 讀近 n 天（含今天）的檔案並彙總 */
export function readUsage(n: number, now = Date.now()): UsageSummary {
  const stores = dayList(twDate(now), n).flatMap((d) => readJsonFile<DayStore>(dayFile(d)) ?? []);
  return summarize(stores);
}

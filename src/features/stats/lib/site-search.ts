import "server-only";
import { dataFile, readJsonFile, readJsonForRewrite, writeJsonFile } from "@/shared/server/data-file";
import { twDate } from "@scripts/lib/tw-time.js";
import { cleanSearchTerm, isClickTarget } from "./site-search-term";

// Ctrl+K 站內搜尋字紀錄（2026-12-02，待辦「流量第二輪⑤」，點子 #12）：下一輪流量研究要知道「大家在站內搜什麼、搜不到什麼」。
// 跟 /go/ 點擊同一種做法（features/stats/lib/go-clicks.ts）：每天每個字一組計數，不存 IP、UA、cookie、時間戳、使用者識別，也沒有「誰搜了什麼」的逐筆紀錄。
// data/site-searches.json：{ days: { "2026-12-02": { "福岡 天氣": { n: 3, miss: 1, clicks: { "/tools/fukuoka-weather": 2 } } } } }，只留近 90 天。
// 字串先過 cleanSearchTerm（site-search-term.ts）：太短、太長、像 email／網址／長數字的不收。同步「讀→改→寫」（見 shared/server/data-file.ts）。

type Row = { n: number; miss: number; clicks?: Record<string, number> };
type Store = { days: Record<string, Record<string, Row>> };
const file = () => dataFile("SITE_SEARCHES_FILE", "site-searches.json");

/** 每天最多幾個不同的字（防止有人灌爆檔案）；超過的新字不收，舊字照樣累計 */
export const MAX_TERMS_PER_DAY = 400;
const KEEP_DAYS = 90;
const MAX_CLICK_TARGETS = 8;

function mutate(now: number, fn: (day: Record<string, Row>) => void) {
  const cur = readJsonForRewrite<Store>(file()); // 壞檔不能當成沒有再覆寫
  if (cur.skip) return;
  const store = cur.value ?? { days: {} };
  const day = twDate(now);
  const rows = (store.days[day] ??= {});
  fn(rows);
  const keep = Object.keys(store.days).sort().slice(-KEEP_DAYS);
  store.days = Object.fromEntries(keep.map((d) => [d, store.days[d]]));
  writeJsonFile(file(), store, { atomic: true });
}

/** 一次搜尋（打字停下來之後）：hit＝有沒有任何結果。回傳有沒有收（字不合格或當天字太多就不收） */
export function recordSearch(rawTerm: unknown, hit: boolean, now = Date.now()): boolean {
  const term = cleanSearchTerm(rawTerm);
  if (!term) return false;
  let saved = false;
  mutate(now, (rows) => {
    if (!Object.hasOwn(rows, term) && Object.keys(rows).length >= MAX_TERMS_PER_DAY) return;
    const r = Object.hasOwn(rows, term) ? rows[term] : (rows[term] = { n: 0, miss: 0 });
    r.n += 1;
    if (!hit) r.miss += 1;
    saved = true;
  });
  return saved;
}

/** 搜尋後點了哪一頁：只累計在已經有紀錄的字底下（沒有先送過搜尋的不收） */
export function recordSearchClick(rawTerm: unknown, href: unknown, now = Date.now()): boolean {
  const term = cleanSearchTerm(rawTerm);
  if (!term || !isClickTarget(href)) return false;
  let saved = false;
  mutate(now, (rows) => {
    if (!Object.hasOwn(rows, term)) return;
    const r = rows[term];
    const clicks = (r.clicks ??= {});
    if (!Object.hasOwn(clicks, href) && Object.keys(clicks).length >= MAX_CLICK_TARGETS) return;
    clicks[href] = (Object.hasOwn(clicks, href) ? clicks[href] : 0) + 1;
    saved = true;
  });
  return saved;
}

export interface SearchSummary {
  /** 搜尋次數最多的字：[字, 次數, 沒結果的次數] */
  top: [string, number, number][];
  /** 沒結果次數最多的字 */
  misses: [string, number][];
  /** 搜尋後點了哪一頁：["字 → 頁面", 次數] */
  clicks: [string, number][];
  total: number;
}

/** from～to（含，台灣日期 YYYY-MM-DD）的彙總；一次都沒有回 null */
export function readSearchSummary(from: string, to: string, topN = 20): SearchSummary | null {
  const days = readJsonFile<Store>(file())?.days ?? {};
  const sum = new Map<string, { n: number; miss: number }>();
  const clicks = new Map<string, number>();
  let total = 0;
  for (const [d, rows] of Object.entries(days)) {
    if (d < from || d > to) continue;
    for (const [term, r] of Object.entries(rows)) {
      const s = sum.get(term) ?? { n: 0, miss: 0 };
      s.n += r.n;
      s.miss += r.miss;
      sum.set(term, s);
      total += r.n;
      for (const [href, c] of Object.entries(r.clicks ?? {})) clicks.set(`${term} → ${href}`, (clicks.get(`${term} → ${href}`) ?? 0) + c);
    }
  }
  if (!sum.size) return null;
  const by = (a: number, b: number) => b - a;
  return {
    top: [...sum].map(([t, s]): [string, number, number] => [t, s.n, s.miss]).sort((a, b) => by(a[1], b[1]) || a[0].localeCompare(b[0])).slice(0, topN),
    misses: [...sum].filter(([, s]) => s.miss > 0).map(([t, s]): [string, number] => [t, s.miss]).sort((a, b) => by(a[1], b[1]) || a[0].localeCompare(b[0])).slice(0, 10),
    clicks: [...clicks].sort((a, b) => by(a[1], b[1])).slice(0, 10),
    total,
  };
}

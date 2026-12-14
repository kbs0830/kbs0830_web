// 國道連假塞車時光機的連假清單（2026-12-14）：哪幾年、哪幾天、每天叫什麼。
// 純資料＋純函式，沒有 `@/` 別名——scripts/fetch-freeway-holiday.mjs、build-freeway-holiday.mjs 用 Node 直接 import 這支。
//
// 日期依人事行政總處行事曆（來源整理在 content/drafts/_research/freeway-holiday-feasibility-2026-12-14.md）：
//   2021 抓不到（TISV 歷史檔從 2021-06-22 開始）；2024 的 228 只放平日一天，不收。
// 每個連假多收「前一天」（出發潮通常在前一天晚上），前一天是上班日，畫面上要標出來。
// 春節用農曆對齊（除夕、初一…），228 用「連假第 N 天」。

export type HolidayKind = "cny" | "228";

export interface HolidayYear {
  year: number;
  /** 連假第一天、最後一天（YYYY-MM-DD，台灣日期） */
  start: string;
  end: string;
  /** 春節才有：除夕 */
  eve?: string;
}

export const HOLIDAYS: Record<HolidayKind, { name: string; years: HolidayYear[] }> = {
  cny: {
    name: "春節",
    years: [
      { year: 2022, start: "2022-01-29", end: "2022-02-06", eve: "2022-01-31" },
      { year: 2023, start: "2023-01-20", end: "2023-01-29", eve: "2023-01-21" },
      { year: 2024, start: "2024-02-08", end: "2024-02-14", eve: "2024-02-09" },
      { year: 2025, start: "2025-01-25", end: "2025-02-02", eve: "2025-01-28" },
      { year: 2026, start: "2026-02-14", end: "2026-02-22", eve: "2026-02-16" },
    ],
  },
  "228": {
    name: "228",
    years: [
      { year: 2022, start: "2022-02-26", end: "2022-02-28" },
      { year: 2023, start: "2023-02-25", end: "2023-02-28" },
      { year: 2025, start: "2025-02-28", end: "2025-03-02" },
      { year: 2026, start: "2026-02-27", end: "2026-03-01" },
    ],
  },
};

const DAY_MS = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(toMs(d) + n * DAY_MS).toISOString().slice(0, 10);
export const diffDays = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY_MS);

/** 一個連假要抓的日期：前一天＋連假每一天 */
export function holidayDates(h: HolidayYear): string[] {
  const out: string[] = [];
  for (let d = addDays(h.start, -1); d <= h.end; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * 對齊用的「第幾天」：春節＝離除夕幾天（除夕 0、初一 1、小年夜 -1）；228＝連假第 N 天（前一天 0）。
 * 不同年份用同一個 key 對到同一欄。
 */
export function dayKey(kind: HolidayKind, h: HolidayYear, date: string): number {
  if (kind === "cny") return diffDays(h.eve!, date);
  return diffDays(h.start, date) + 1;
}

const NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

/** 第幾天 → 畫面上的名稱 */
export function dayLabel(kind: HolidayKind, key: number): string {
  if (kind === "228") return key === 0 ? "前一天" : `第 ${key} 天`;
  if (key === 0) return "除夕";
  if (key === -1) return "小年夜";
  if (key < -1) return `除夕前 ${-key} 天`;
  return `初${NUM[key] ?? key}`;
}

/** "春節初二"、"228 連假第 1 天" */
export const dayName = (kind: HolidayKind, key: number) => (kind === "cny" ? `春節${dayLabel(kind, key)}` : `228 連假${dayLabel(kind, key)}`);

export const isHoliday = (h: HolidayYear, date: string) => date >= h.start && date <= h.end;

/** 全部要抓的日期（排序、去重） */
export function allDates(): string[] {
  const set = new Set<string>();
  for (const k of Object.keys(HOLIDAYS) as HolidayKind[]) for (const y of HOLIDAYS[k].years) for (const d of holidayDates(y)) set.add(d);
  return [...set].toSorted();
}

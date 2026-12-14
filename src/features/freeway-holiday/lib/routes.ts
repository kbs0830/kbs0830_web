// 時光機收哪幾條路（2026-12-14）：只有 M05A 有門架資料的國 1、國 3、國 5、汐五高架。
// 國 3 甲的門架方向是南北、路段是東西，對不上；五楊高架在 sections.json 沒有路段，都不收。
// 純資料，沒有 `@/` 別名（scripts/build-freeway-holiday.mjs 也 import 這支）。
import type { HolidayKind } from "./holidays.ts";

export interface Route {
  code: string;
  road: string;
  name: string;
  dirs: { dir: "S" | "N"; label: string }[];
}

export const ROUTES: Route[] = [
  { code: "1", road: "國道1號", name: "國 1", dirs: [{ dir: "S", label: "南下" }, { dir: "N", label: "北上" }] },
  { code: "3", road: "國道3號", name: "國 3", dirs: [{ dir: "S", label: "南下" }, { dir: "N", label: "北上" }] },
  { code: "5", road: "國道5號", name: "國 5", dirs: [{ dir: "S", label: "往宜蘭" }, { dir: "N", label: "往台北" }] },
  { code: "1h", road: "國道1號汐止五股高架道路", name: "汐五高架", dirs: [{ dir: "S", label: "往五股" }, { dir: "N", label: "往汐止" }] },
];

/** 沒有歷史門架資料的國道（頁面上要寫清楚） */
export const NOT_COVERED = "國 2、國 4、國 6、國 8、國 10";

export const fileName = (kind: HolidayKind, code: string, dir: string) => `${kind}-${code}-${dir.toLowerCase()}.json`;
export const fileUrl = (kind: HolidayKind, code: string, dir: string) => `/freeway-holiday/${fileName(kind, code, dir)}`;

export function routeLabel(code: string, dir: string): string {
  const r = ROUTES.find((x) => x.code === code);
  return r ? `${r.name} ${r.dirs.find((d) => d.dir === dir)?.label ?? dir}` : code;
}

// ---------------------------------------------------------------- 產出的 JSON 形狀（build 腳本寫、頁面讀）

export interface HolidayDay {
  year: number;
  date: string;
  /** 對齊用：春節＝離除夕幾天、228＝連假第 N 天（前一天 0） */
  key: number;
  /** false＝連假前一天（上班日） */
  off: boolean;
  /** 跟 sections 同順序，每段一個 48 字元字串（downsample.ts encodeDay） */
  v: string[];
}

export interface HolidayFile {
  kind: HolidayKind;
  code: string;
  dir: string;
  source: string;
  /** [SectionID, 起點交流道, 終點交流道, 長度 km]，依行車方向排 */
  sections: [string, string, string, number][];
  days: HolidayDay[];
}

export function isHolidayFile(x: unknown): x is HolidayFile {
  const o = x as HolidayFile | null;
  return !!o && typeof o === "object" && Array.isArray(o.sections) && Array.isArray(o.days) && o.days.every((d) => Array.isArray(d.v) && d.v.length === o.sections.length);
}

import raw from "../data/timetable.json";
import type { Dir, Train } from "./overtaking";

// 高鐵時刻表資料（2026-12-02）。檔案由 scripts/build-thsr-timetable.py 從台灣高鐵官網的時刻表 PDF 產生。
// 純資料、沒有 React：待避小工具與車次編號小工具共用。

interface Raw {
  source: { label: string; labelEn: string; url: string };
  /** 時刻表適用日 YYYY-MM-DD */
  effective: string;
  /** PDF 上的發行日 YYYY-MM-DD */
  printed: string;
  stations: { zh: string; en: string }[];
  trains: Train[];
}
const DATA = raw as unknown as Raw;

export const SOURCE = DATA.source;
export const EFFECTIVE = DATA.effective;
export const PRINTED = DATA.printed;
export const STATIONS = DATA.stations;
export const TRAINS: readonly Train[] = DATA.trains;

/** 「2026/2/2」這種不補零的寫法 */
export function ymdZh(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}/${m}/${d}`;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function ymdEn(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export const DAYS_ZH = ["一", "二", "三", "四", "五", "六", "日"] as const;
export const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const DIR_LABEL: Record<Dir, { zh: string; en: string }> = { S: { zh: "南下", en: "Southbound" }, N: { zh: "北上", en: "Northbound" } };

export function trainByNo(no: number): Train | undefined {
  return TRAINS.find((t) => t.no === no);
}

export const first = (t: Train) => t.stops[0];
export const last = (t: Train) => t.stops[t.stops.length - 1];

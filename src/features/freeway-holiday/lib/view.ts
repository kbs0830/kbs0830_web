// 國道連假塞車時光機：畫面要的數字（2026-12-14）。純函式，server 算第一屏、client 換選項時重算，單元測試直接跑。
// 「壅塞」照 /tools/freeway 的 TDX 分級：時速不到 40（4、5 級）。等級：80↑ 1、60～79 2、40～59 3、25～39 4、不到 25 5。
import { BINS, decodeDay } from "./downsample";
import type { HolidayDay, HolidayFile } from "./routes";

export const JAM_SPEED = 40;

export function speedLevel(v: number): 1 | 2 | 3 | 4 | 5 {
  return v >= 80 ? 1 : v >= 60 ? 2 : v >= 40 ? 3 : v >= 25 ? 4 : 5;
}

/** 第 i 格 → "15:30" */
export const slotTime = (i: number) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
/** 第 i 格 → "15:30–16:00" */
export const slotRange = (i: number) => `${slotTime(i)}–${i + 1 >= BINS ? "24:00" : slotTime(i + 1)}`;

export interface Slot {
  i: number;
  /** 整條路平均時速（總長÷總時間，只算有資料的段）；沒資料 null */
  avg: number | null;
  /** 時速不到 40 的路段總長（公里） */
  jamKm: number;
  /** 這格最慢的一段 */
  worst: { idx: number; speed: number } | null;
}

export interface DayView {
  day: HolidayDay;
  grid: (number | null)[][];
  slots: Slot[];
  /** 整天最塞的一格（壅塞公里最多；平手看平均時速低的）；一整天都沒壅塞是 null */
  peak: Slot | null;
  /** 整天最慢的一格一段 */
  slowest: { slot: number; idx: number; speed: number } | null;
}

export function findDay(file: Pick<HolidayFile, "days">, year: number, key: number): HolidayDay | null {
  return file.days.find((d) => d.year === year && d.key === key) ?? null;
}

export function dayView(file: Pick<HolidayFile, "sections">, day: HolidayDay): DayView {
  const grid = day.v.map(decodeDay);
  const lens = file.sections.map((s) => s[3]);
  const slots: Slot[] = [];
  for (let i = 0; i < BINS; i++) {
    let dist = 0;
    let time = 0;
    let jamKm = 0;
    let worst: Slot["worst"] = null;
    grid.forEach((row, idx) => {
      const v = row[i];
      if (v === null || v <= 0) return;
      dist += lens[idx];
      time += lens[idx] / v;
      if (v < JAM_SPEED) jamKm += lens[idx];
      if (!worst || v < worst.speed) worst = { idx, speed: v };
    });
    slots.push({ i, avg: time > 0 ? dist / time : null, jamKm: Math.round(jamKm * 10) / 10, worst });
  }
  const jammed = slots.filter((s) => s.jamKm > 0);
  const peak = jammed.length ? jammed.toSorted((a, b) => b.jamKm - a.jamKm || (a.avg ?? 999) - (b.avg ?? 999))[0] : null;
  let slowest: DayView["slowest"] = null;
  for (const s of slots) if (s.worst && (!slowest || s.worst.speed < slowest.speed)) slowest = { slot: s.i, idx: s.worst.idx, speed: s.worst.speed };
  return { day, grid, slots, peak, slowest };
}

export type RankKey = "jam" | "avg";

/** 時段排行：jam＝壅塞公里、avg＝平均時速；沒資料的格排最後 */
export function rankSlots(slots: readonly Slot[], key: RankKey, dir: "asc" | "desc"): Slot[] {
  const val = (s: Slot) => (key === "jam" ? s.jamKm : s.avg);
  const sign = dir === "asc" ? 1 : -1;
  return slots
    .filter((s) => s.avg !== null)
    .toSorted((a, b) => sign * ((val(a) ?? 0) - (val(b) ?? 0)) || a.i - b.i);
}

/** 同一天（同一個 key）各年份；年份新的在前 */
export function sameDayYears(file: HolidayFile, key: number) {
  return file.days
    .filter((d) => d.key === key)
    .toSorted((a, b) => b.year - a.year)
    .map((d) => dayView(file, d));
}

/** 這份檔有哪些 key（排序），以及每個 key 有哪幾年 */
export function keysOf(file: Pick<HolidayFile, "days">) {
  const m = new Map<number, number[]>();
  for (const d of file.days) m.set(d.key, [...(m.get(d.key) ?? []), d.year]);
  return [...m].toSorted((a, b) => a[0] - b[0]).map(([key, years]) => ({ key, years: years.toSorted((a, b) => b - a) }));
}

/** 只留某個 key 的日子（server 給第一屏用，client 之後再抓整份） */
export function trimToKey(file: HolidayFile, key: number): HolidayFile {
  return { ...file, days: file.days.filter((d) => d.key === key) };
}

/** 歷年同一天最塞時段的範圍（例如 "14:00～17:30"）；少於 2 年有壅塞就不說 */
export function peakSpread(views: readonly DayView[]): { from: number; to: number; years: number; of: number } | null {
  const peaks = views.flatMap((v) => (v.peak ? [v.peak.i] : []));
  if (peaks.length < 2) return null;
  return { from: Math.min(...peaks), to: Math.max(...peaks), years: peaks.length, of: views.length };
}

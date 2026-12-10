import { zoneParts } from "@/shared/format";

// 班號查詢的時間算術（2026-12-10）。表定的起降時間都是「當地時間」（TDX 班表的寫法）；台灣 UTC+8、日本 UTC+9，沒有夏令時間。
// 不用 Date／Temporal 算時差：兩邊差固定 1 小時，用分鐘數加減就夠，也不會因為瀏覽器或伺服器時區不同而變。

export const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const p2 = (n: number) => String(n).padStart(2, "0");
export const fmtMin = (m: number) => {
  const t = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`;
};

/** 飛行時間（分鐘）：抵達與起飛都換成同一個時區再相減，跨午夜加一天。dep／arr 是各自的當地時間 HH:MM，fromOff／toOff 是各自的 UTC 偏移（小時） */
export function flightMinutes(dep: string, arr: string, fromOff: number, toOff: number): number {
  const d = toMin(arr) - toOff * 60 - (toMin(dep) - fromOff * 60);
  return ((d % 1440) + 1440) % 1440;
}

/** 抵達當地的日期比起飛當地的日期晚幾天（只會是 0 或 1；紅眼班機是 1） */
export function arrivalDayShift(dep: string, minutes: number, fromOff: number, toOff: number): number {
  return Math.floor((toMin(dep) + minutes + (toOff - fromOff) * 60) / 1440);
}

/** 某個當地時間換成台灣時間的 HH:MM（日本 −1 小時） */
export const toTaiwanTime = (hm: string, off: number) => fmtMin(toMin(hm) - (off - 8) * 60);

/** 「2 小時 10 分」／"2h 10m"（不到 1 小時只寫分鐘） */
export function durationLabel(min: number, en: boolean): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (en) return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
  return h ? (m ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分`;
}

/** 某個時區現在的日期（YYYY-MM-DD）與星期（0＝週一…6＝週日）。now 由呼叫端傳進來（頁面在 connection() 之後才取 Date.now()） */
export function zoneToday(now: number, tz: string): { date: string; weekday: number } {
  const p = zoneParts(now, tz);
  const date = `${String(p.year).padStart(4, "0")}-${p2(p.month)}-${p2(p.day)}`;
  return { date, weekday: (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 };
}

/** 日期字串（YYYY-MM-DD）的星期：0＝週一…6＝週日 */
export const weekdayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

/** 日期加減幾天（UTC 日期運算，不受時區影響） */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

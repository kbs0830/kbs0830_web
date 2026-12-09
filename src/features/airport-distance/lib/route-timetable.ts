import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";

// 航線頁的「時刻表」（2026-12-02，TODO「流量：航線時刻表頁」，使用者：「我缺流量啊」）。
// 資料＝小港機場看板的記錄（data/airport-delays.json，每 20 分鐘記一次，同一班同一天只留一筆），
// 所以只有「高雄這一端」的時間：高雄出發看起飛時間、飛往高雄看抵達時間；對方機場那一端的時間看板沒有，不編。
// 看板記錄偶爾會漏（那一輪機場網站抓不到），所以不說「每天都有」，只說「近 N 天裡有幾天出現」。

/** 看板「對方機場」欄的寫法（2026-12-02 從 airport-delays.json 實際出現的值對照） */
export const BOARD_PLACES: Record<string, string> = {
  FUK: "福岡",
  NRT: "東京/成田",
  HND: "東京/羽田",
  KIX: "大阪/關西",
  NGO: "名古屋",
  CTS: "札幌",
  OKA: "沖繩",
};

export interface TimetableRow {
  code: string;
  airline: string | null;
  /** 最常出現的時間（HH:MM，高雄當地時間）與其他出現過的時間 */
  main: string;
  others: { t: string; n: number }[];
  /** 近 N 天裡有幾天出現 */
  seen: number;
}

export interface Timetable {
  /** 統計的天數（有記錄的日子；今天還沒過完，天數夠就不算進去） */
  days: number;
  from: string;
  to: string;
  rows: TimetableRow[];
  /** 同一天最多出現幾班（只看統計的那些天） */
  perDayMax: number;
}

/** dir：dep＝高雄出發、arr＝抵達高雄；place＝看板的對方機場。windowDays：最近幾天；todayDate：台灣今天（YYYY-MM-DD） */
export function timetable(store: DelayStore | null, place: string, dir: "dep" | "arr", todayDate: string, windowDays = 14): Timetable | null {
  const all = Object.keys(store?.days ?? {}).filter((d) => d <= todayDate).toSorted().slice(-windowDays);
  if (!store || all.length === 0) return null;
  const done = all.filter((d) => d < todayDate);
  const dates = done.length >= 3 ? done : all; // 今天只記到現在，天數夠就不算它（不然會低估「出現幾天」）
  const by = new Map<string, { times: Map<string, number>; days: Set<string> }>();
  let perDayMax = 0;
  for (const d of dates) {
    let n = 0;
    const seenToday = new Set<string>();
    for (const e of Object.values(store.days[d])) {
      if (e.dir !== dir || e.place !== place) continue;
      const g = by.get(e.code) ?? { times: new Map(), days: new Set() };
      g.times.set(e.sched, (g.times.get(e.sched) ?? 0) + 1);
      g.days.add(d);
      by.set(e.code, g);
      if (!seenToday.has(`${e.code}|${e.sched}`)) {
        seenToday.add(`${e.code}|${e.sched}`);
        n++;
      }
    }
    perDayMax = Math.max(perDayMax, n);
  }
  if (by.size === 0) return null;
  const rows: TimetableRow[] = [...by].map(([code, g]) => {
    const times = [...g.times].map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t));
    return { code, airline: airlineOf(code), main: times[0].t, others: times.slice(1).toSorted((a, b) => a.t.localeCompare(b.t)), seen: g.days.size };
  });
  rows.sort((a, b) => a.main.localeCompare(b.main) || a.code.localeCompare(b.code));
  return { days: dates.length, from: dates[0], to: dates.at(-1)!, rows, perDayMax };
}

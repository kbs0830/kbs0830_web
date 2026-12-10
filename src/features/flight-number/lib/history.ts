import { delayMinutes, type DelayStore } from "@/features/airports/lib/airport-delays";
import { flightKey } from "@/features/flight-number/lib/normalize";
import { addDays, weekdayOf } from "@/features/flight-number/lib/times";

// 班號在小港看板的歷史（2026-12-10，新功能「班號查詢」）。
// 資料＝data/airport-delays.json（網站每 20 分鐘把小港看板記一次、同一班同一天只留最後狀態，2026-11-25 起；features/airports/lib/airport-delays.ts）。
// 所以只有「高雄這一端」的紀錄，而且記錄偶爾會漏（那一輪機場網站抓不到）：畫面只說「近 N 天裡有幾天出現」，不說「每天都有」，也不拿來證明「那天沒飛」。
// 準點的定義跟 /airports/khh 一樣：晚 15 分鐘以內算準時，取消不算準時；今天還沒結束的班次不列進統計。

export type DayState = "ontime" | "late" | "cancelled" | "seen" | "none" | "unrecorded";
export type DayCell = {
  date: string;
  /** ontime／late／cancelled＝這天有出現且已結束；seen＝出現了但還沒結束（今天）；none＝這天有記錄但沒出現這班；unrecorded＝這天沒有記錄（記錄器還沒開或漏了） */
  state: DayState;
  late: number | null;
};

export type Observed = { dir: "dep" | "arr"; place: string; sched: string; n: number };

export type FlightHistory = {
  from: string;
  to: string;
  /** 這個區間裡有記錄的天數 */
  recordedDays: number;
  daysSeen: number;
  onTime: number;
  late: number;
  cancelled: number;
  /** 已結束的班次數＝準點＋延誤＋取消 */
  finished: number;
  /** 準點率（%）：已結束的班次少於 5 班不給 */
  onTimePct: number | null;
  /** 延誤的班次平均晚幾分鐘；沒有延誤是 null */
  avgLate: number | null;
  /** 看到過的星期（0＝週一） */
  weekdays: boolean[];
  cells: DayCell[];
  /** 出現過的（方向、對方機場、表定時間），次數多的在前 */
  observed: Observed[];
};

const MIN_FOR_PCT = 5;

/** keys：這班的所有鍵（營運班號＋共掛班號）；today：台灣今天（YYYY-MM-DD）；windowDays：往前看幾天（含今天） */
export function flightHistory(store: DelayStore | null, keys: ReadonlySet<string>, today: string, windowDays = 28): FlightHistory | null {
  if (!store?.days) return null;
  const dates = Array.from({ length: windowDays }, (_, i) => addDays(today, i - windowDays + 1)).filter((d) => d >= store.since && d <= today);
  if (dates.length === 0) return null;
  const cells: DayCell[] = [];
  const obs = new Map<string, Observed>();
  const weekdays = Array.from({ length: 7 }, () => false);
  let onTime = 0;
  let late = 0;
  let cancelled = 0;
  let lateSum = 0;
  let daysSeen = 0;
  let recordedDays = 0;
  for (const date of dates) {
    const day = store.days[date];
    if (!day) {
      cells.push({ date, state: "unrecorded", late: null });
      continue;
    }
    recordedDays++;
    const mine = Object.values(day).filter((e) => keys.has(flightKey(e.code)));
    if (mine.length === 0) {
      cells.push({ date, state: "none", late: null });
      continue;
    }
    daysSeen++;
    weekdays[weekdayOf(date)] = true;
    let state: DayState = "seen";
    let worstLate: number | null = null;
    for (const e of mine) {
      const k = `${e.dir}|${e.place}|${e.sched}`;
      const o = obs.get(k);
      if (o) o.n++;
      else obs.set(k, { dir: e.dir, place: e.place, sched: e.sched, n: 1 });
      // 今天還沒結束的班次不算（跟延誤統計同一個口徑）
      const final = e.kind === "done" || e.kind === "cancelled" || (date < today && e.kind === "delayed");
      if (!final) continue;
      if (e.kind === "cancelled") {
        cancelled++;
        state = "cancelled";
        continue;
      }
      const d = delayMinutes(e.sched, e.changed);
      if (d === null) continue;
      if (d <= 15) {
        onTime++;
        if (state === "seen") state = "ontime";
      } else {
        late++;
        lateSum += d;
        if (state !== "cancelled") state = "late";
        worstLate = Math.max(worstLate ?? 0, d);
      }
    }
    cells.push({ date, state, late: worstLate });
  }
  if (daysSeen === 0) return null;
  const finished = onTime + late + cancelled;
  return {
    from: dates[0],
    to: dates.at(-1)!,
    recordedDays,
    daysSeen,
    onTime,
    late,
    cancelled,
    finished,
    onTimePct: finished >= MIN_FOR_PCT ? Math.round((onTime / finished) * 100) : null,
    avgLate: late ? Math.round(lateSum / late) : null,
    weekdays,
    cells,
    observed: [...obs.values()].toSorted((a, b) => b.n - a.n || a.sched.localeCompare(b.sched)),
  };
}

/** 小港看板上記錄過的所有班號（鍵）；「查不到時的建議」也能建議看板上有的班號 */
export function boardKeys(store: DelayStore | null): Map<string, { place: string; dir: "dep" | "arr"; sched: string }> {
  const out = new Map<string, { place: string; dir: "dep" | "arr"; sched: string }>();
  for (const day of Object.values(store?.days ?? {}))
    for (const e of Object.values(day)) {
      const k = flightKey(e.code);
      if (!out.has(k)) out.set(k, { place: e.place, dir: e.dir, sched: e.sched });
    }
  return out;
}

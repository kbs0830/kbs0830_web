import type { Flight } from "@/features/airports/lib/airport-board";
import { delayMinutes } from "@/features/airports/lib/airport-delays";

// 小港機場「今天到目前為止」的準點／延誤摘要（流量待辦 #14，2026-12-02）。純函式，資料就是 /airports/khh 用的那份看板。
// 口徑（頁面上也寫出來，不自己發明）：
//   - 延誤＝實際／預計時間比表定晚「超過 15 分鐘」（跟延誤記錄器 airport-delays.ts 同一條線，國際慣例的準點定義）
//   - 準點率只算「已經飛走／已經到了」的班次（看板狀態＝已起飛、已抵達）；還沒飛的不知道最後晚多少，不算進去
//   - 還沒飛、但看板已標延誤或預計時間晚超過 15 分鐘的，單獨列「已預告延誤」
//   - 取消：看板標取消的，整天都算（未來的班次也算）
export const LATE_MIN = 15;

export interface LateFlight {
  flight: Flight;
  /** 晚幾分鐘；看板標延誤但沒給預計時間時是 null */
  minutes: number | null;
  /** done＝已經飛走／到了，pending＝還沒，預告延誤 */
  state: "done" | "pending";
}

export interface DirPunctuality {
  /** 今天這個方向的班次（含取消） */
  total: number;
  /** 已飛走／已到的班次（準點率的分母） */
  completed: number;
  onTime: number;
  late: number;
  cancelled: number;
  /** 已預告延誤（還沒飛） */
  pendingLate: number;
  /** 已結束的延誤班次平均晚幾分鐘（沒有延誤是 null） */
  avgLate: number | null;
  maxLate: number | null;
  /** 準點率 %（一位小數）；已結束的班次太少（< 5）就是 null，不給一個沒意義的百分比 */
  onTimePct: number | null;
  /** 延誤（含預告）與取消的班次，晚最多的在前、取消排最後 */
  problems: LateFlight[];
  cancelledFlights: Flight[];
}

export function todayPunctuality(flights: Flight[], dir: Flight["dir"]): DirPunctuality {
  const mine = flights.filter((f) => f.dir === dir);
  let completed = 0;
  let onTime = 0;
  let sumLate = 0;
  let late = 0;
  let maxLate: number | null = null;
  const problems: LateFlight[] = [];
  const cancelledFlights: Flight[] = [];
  for (const f of mine) {
    if (f.kind === "cancelled") {
      cancelledFlights.push(f);
      continue;
    }
    const m = delayMinutes(f.sched, f.changed);
    const isLate = m !== null && m > LATE_MIN;
    if (f.kind === "done") {
      completed++;
      if (isLate) {
        late++;
        sumLate += m;
        maxLate = Math.max(maxLate ?? 0, m);
        problems.push({ flight: f, minutes: m, state: "done" });
      } else onTime++;
    } else if (isLate || f.kind === "delayed") {
      problems.push({ flight: f, minutes: m !== null && m > 0 ? m : null, state: "pending" });
    }
  }
  problems.sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0) || a.flight.sched.localeCompare(b.flight.sched));
  return {
    total: mine.length,
    completed,
    onTime,
    late,
    cancelled: cancelledFlights.length,
    pendingLate: problems.filter((p) => p.state === "pending").length,
    avgLate: late ? Math.round(sumLate / late) : null,
    maxLate,
    onTimePct: completed >= 5 ? Math.round((onTime / completed) * 1000) / 10 : null,
    problems,
    cancelledFlights: cancelledFlights.toSorted((a, b) => a.sched.localeCompare(b.sched)),
  };
}

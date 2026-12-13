import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { delayMinutes } from "@/features/airports/lib/airport-delays";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";
import { AIRPORT_ZH, JAPAN_IATA } from "@scripts/lib/airport-zh.js";
import { twDate } from "@scripts/lib/tw-time.js";

// 小港機場準點率（2026-12-12，工具盤點 N4）。純函式，資料就是延誤記錄器累積的 data/airport-delays.json
// （features/airports/lib/airport-delay-recorder.ts 每 20 分鐘記一次小港看板，同一班同一天只留最後看到的狀態），不另外抓任何外部資料。
//
// 口徑（頁面上也寫出來，跟 /airports 的延誤統計、/airports/khh 的「今天」準點率同一條線）：
//   - 準點＝實際／預計時間比表定晚「15 分鐘以內」（含提早）。晚超過 15 分鐘＝延誤。取消不算準點。
//   - 只算「已經結束」的班次：看板狀態＝已起飛、已抵達（done）或取消（cancelled）。還沒飛、登機中的不知道最後晚多少，不算。
//   - 準點率＝準點班次 ÷（結束的班次＋取消）；取消率＝取消 ÷ 同一個分母。
//   - 平均延誤＝有飛的班次平均晚幾分鐘，提早的算 0（跟 summarizeDelays 一樣），取消的不算進去。
//   - 出發（高雄起飛）與抵達（飛抵高雄）合在一起算：同一條航線兩個方向的班次都算進這條航線。
//   - 樣本不足：結束的班次不到 MIN_SAMPLE 班的航線、航空公司，只列班數、不排名（幾班的百分比沒有意義）。
// 時間窗：最近 WINDOW_DAYS 天（台灣日期，含今天）。記錄從 11/25 才開始，不滿 30 天就老實用「實際有資料的天數」，頁面會寫出來。

/** 晚超過幾分鐘算延誤 */
export const LATE_MIN = 15;
/** 結束的班次不到這個數字就標「樣本不足」不排名 */
export const MIN_SAMPLE = 20;
export const WINDOW_DAYS = 30;

/**
 * 機場代碼對照表（scripts/lib/airport-zh.js 的 JAPAN_IATA）裡的日本機場中文名，去掉看板寫法的斜線（「東京/成田」→「東京成田」）。
 * 看板的對方機場欄只寫城市（「沖繩」「札幌」），對照表寫得比較長（「沖繩那霸」），所以用「看板名稱是對照表名稱的開頭」來比。
 */
const JAPAN_NAMES: readonly string[] = JAPAN_IATA.map((c) => (AIRPORT_ZH as Record<string, string>)[c]).filter((n): n is string => !!n);
/** 例外補充：看板有、但對照表沒有的日本航點（2026-12-13：岐阜）。平常不用加，新航點只要在 airport-zh.js 的日本區補上就會自動算進來 */
export const JAPAN_EXTRA_PLACES: ReadonlySet<string> = new Set(["岐阜"]);

/** 看板「對方機場」欄的值是不是日本機場 */
export function isJapanPlace(place: string): boolean {
  if (JAPAN_EXTRA_PLACES.has(place)) return true;
  const p = place.replaceAll("/", "").trim();
  return p.length >= 2 && JAPAN_NAMES.some((n) => n.startsWith(p));
}

/** airlineOf（班號前兩碼對照）沒有收的航空公司：這些是看板上實際出現過的前綴（2026-12-12），名稱是航空公司的通用中文名 */
const EXTRA_AIRLINES: Record<string, string> = {
  AE: "華信航空",
  B7: "立榮航空",
  DA: "德安航空",
  NX: "澳門航空",
  UO: "香港快運",
  TW: "德威航空",
  BX: "釜山航空",
  "7C": "濟州航空",
  "9C": "春秋航空",
  "5J": "宿霧太平洋航空",
  VJ: "越捷航空",
  VN: "越南航空",
  TG: "泰國航空",
  MU: "中國東方航空",
  CZ: "中國南方航空",
  HO: "吉祥航空",
  MF: "廈門航空",
  Z2: "菲律賓亞洲航空",
};

export const airlineName = (prefix: string): string => airlineOf(prefix) ?? EXTRA_AIRLINES[prefix] ?? prefix;

export interface Group {
  /** 航空公司代碼（BR）或看板的航點名稱（福岡） */
  key: string;
  label: string;
  /** 結束的班次（飛完＋取消）＝準點率的分母 */
  n: number;
  operated: number;
  onTime: number;
  late: number;
  cancelled: number;
  /** 準點率 %、取消率 %（一位小數）；沒有班次是 null */
  onTimePct: number | null;
  cancelPct: number | null;
  /** 有飛的班次平均晚幾分鐘（一位小數，提早算 0）；沒有班次是 null */
  avgDelay: number | null;
  /** 延誤班次（晚超過 15 分）平均晚幾分鐘；沒有延誤是 null */
  avgWhenLate: number | null;
  /** 班次夠不夠排名（n ≥ MIN_SAMPLE） */
  enough: boolean;
  /** 只有航點有：是不是日本航點 */
  japan?: boolean;
}

export interface PunctualityReport {
  /** 時間窗的上限（30） */
  windowDays: number;
  /** 實際有資料的天數 */
  days: number;
  /** 實際有資料的第一天、最後一天（YYYY-MM-DD）；沒資料是 null */
  from: string | null;
  to: string | null;
  all: Group;
  japan: Group;
  fukuoka: Group;
  /** 航點（兩個方向合併）。排名時只用 enough 的 */
  routes: Group[];
  airlines: { all: Group[]; japan: Group[]; fukuoka: Group[] };
}

interface Acc {
  n: number;
  operated: number;
  onTime: number;
  late: number;
  cancelled: number;
  sumDelay: number;
  sumLate: number;
}
const blank = (): Acc => ({ n: 0, operated: 0, onTime: 0, late: 0, cancelled: 0, sumDelay: 0, sumLate: 0 });
const round1 = (x: number) => Math.round(x * 10) / 10;

function toGroup(key: string, label: string, a: Acc, japan?: boolean): Group {
  return {
    key,
    label,
    n: a.n,
    operated: a.operated,
    onTime: a.onTime,
    late: a.late,
    cancelled: a.cancelled,
    onTimePct: a.n ? round1((a.onTime / a.n) * 100) : null,
    cancelPct: a.n ? round1((a.cancelled / a.n) * 100) : null,
    avgDelay: a.operated ? round1(a.sumDelay / a.operated) : null,
    avgWhenLate: a.late ? round1(a.sumLate / a.late) : null,
    enough: a.n >= MIN_SAMPLE,
    ...(japan === undefined ? {} : { japan }),
  };
}

/** 排名順序：準點率高→低，同分時平均延誤短的、班次多的在前，最後比名稱（結果固定，測試與畫面才不會跳） */
export const byOnTime = (a: Group, b: Group) =>
  (b.onTimePct ?? -1) - (a.onTimePct ?? -1) || (a.avgDelay ?? 0) - (b.avgDelay ?? 0) || b.n - a.n || a.label.localeCompare(b.label, "zh-Hant");

/**
 * 近 windowDays 天（台灣日期、含今天）的準點率。
 * 今天還沒過完：只有「已經飛完」的班次進統計，所以不會因為晚上的班還沒飛而偏掉；取消則整天算。
 */
export function punctualityReport(store: DelayStore | null, now: number, windowDays = WINDOW_DAYS): PunctualityReport {
  const from = twDate(now - (windowDays - 1) * 86400_000);
  const to = twDate(now);
  const all = blank();
  const japan = blank();
  const fuk = blank();
  const places = new Map<string, Acc>();
  const air = { all: new Map<string, Acc>(), japan: new Map<string, Acc>(), fukuoka: new Map<string, Acc>() };
  const dates = new Set<string>();

  const add = (a: Acc, kind: "done" | "cancelled", d: number) => {
    a.n++;
    if (kind === "cancelled") {
      a.cancelled++;
      return;
    }
    a.operated++;
    a.sumDelay += Math.max(0, d);
    if (d > LATE_MIN) {
      a.late++;
      a.sumLate += d;
    } else a.onTime++;
  };
  const bump = (m: Map<string, Acc>, key: string, kind: "done" | "cancelled", d: number) => add(m.getOrInsertComputed(key, blank), kind, d);

  for (const [date, entries] of Object.entries(store?.days ?? {})) {
    if (date < from || date > to) continue;
    for (const e of Object.values(entries)) {
      if (e.kind !== "done" && e.kind !== "cancelled") continue; // 還沒結束（scheduled／active／delayed）不知道最後晚多少
      const d = e.kind === "done" ? delayMinutes(e.sched, e.changed) : 0;
      if (d === null) continue;
      dates.add(date);
      const prefix = e.code.slice(0, 2);
      const isJp = isJapanPlace(e.place);
      add(all, e.kind, d);
      bump(places, e.place, e.kind, d);
      bump(air.all, prefix, e.kind, d);
      if (isJp) {
        add(japan, e.kind, d);
        bump(air.japan, prefix, e.kind, d);
      }
      if (e.place === "福岡") {
        add(fuk, e.kind, d);
        bump(air.fukuoka, prefix, e.kind, d);
      }
    }
  }
  const sorted = [...dates].toSorted();
  const groups = (m: Map<string, Acc>, label: (k: string) => string, jp?: (k: string) => boolean) =>
    [...m].map(([k, a]) => toGroup(k, label(k), a, jp?.(k))).toSorted(byOnTime);
  return {
    windowDays,
    days: sorted.length,
    from: sorted[0] ?? null,
    to: sorted.at(-1) ?? null,
    all: toGroup("all", "全部", all),
    japan: toGroup("japan", "日本線", japan),
    fukuoka: toGroup("FUK", "福岡", fuk),
    routes: groups(places, (k) => k, (k) => isJapanPlace(k)),
    airlines: {
      all: groups(air.all, airlineName),
      japan: groups(air.japan, airlineName),
      fukuoka: groups(air.fukuoka, airlineName),
    },
  };
}

/** 排名裡最準／最不準的（只看樣本夠的）；只有 0 或 1 個夠格時，worst 是 null（不能自己跟自己比） */
export function bestWorst(list: Group[]): { best: Group | null; worst: Group | null } {
  const ok = list.filter((g) => g.enough && g.onTimePct !== null).toSorted(byOnTime);
  return { best: ok[0] ?? null, worst: ok.length >= 2 ? ok.at(-1)! : null };
}

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
const pct = (x: number | null) => (x === null ? "—" : `${x}%`);

/** 時間窗的白話：「最近 18 天（11/25～12/12）」；不滿 30 天時多一句說明 */
export function windowText(r: PunctualityReport): { span: string; partial: string | null } {
  if (!r.days || !r.from || !r.to) return { span: "目前沒有資料", partial: null };
  const span = `最近 ${r.days} 天（${md(r.from)}～${md(r.to)}）`;
  return { span, partial: r.days < r.windowDays ? `記錄從 ${md(r.from)} 才開始，還不滿 ${r.windowDays} 天；到滿 ${r.windowDays} 天為止會一直往後累積，之後只算最近 ${r.windowDays} 天。` : null };
}

/** 頁面最上面的白話結論（每一句都是從同一份 report 算出來的，不手寫數字） */
export function headlines(r: PunctualityReport): string[] {
  if (!r.all.n) return ["目前記錄裡還沒有已經結束的班次，等累積一些資料再來看。"];
  const { span } = windowText(r);
  const out: string[] = [];
  out.push(
    `${span}小港共有 ${r.all.n} 班已經飛完或取消，其中 ${pct(r.all.onTimePct)} 準點（表定時間後 ${LATE_MIN} 分鐘內），平均每班晚 ${r.all.avgDelay ?? 0} 分鐘，取消 ${r.all.cancelled} 班（${pct(r.all.cancelPct)}）。`,
  );
  if (r.japan.n) {
    const { best, worst } = bestWorst(r.routes.filter((g) => g.japan));
    let s = `日本線共 ${r.japan.n} 班：準點率 ${pct(r.japan.onTimePct)}，平均晚 ${r.japan.avgDelay ?? 0} 分鐘。`;
    if (best) s += `航點裡最準的是${best.label}（${pct(best.onTimePct)}，${best.n} 班）`;
    if (best && worst) s += `，最常晚點的是${worst.label}（${pct(worst.onTimePct)}，${worst.n} 班）`;
    if (best) s += "。";
    const few = r.routes.filter((g) => g.japan && !g.enough).length;
    if (few) s += `另有 ${few} 個日本航點樣本不足，不排名。`;
    out.push(s);
  }
  if (r.fukuoka.n) {
    // 福岡的航空公司只有幾家、各自班次也不多：把樣本夠的全部列出來（準點率高到低），不硬選「最準」——差幾個百分點在這個班數下可能只是一兩班的差別
    const list = r.airlines.fukuoka.filter((g) => g.enough).slice(0, 5);
    let s = `飛福岡共 ${r.fukuoka.n} 班：準點率 ${pct(r.fukuoka.onTimePct)}，平均晚 ${r.fukuoka.avgDelay ?? 0} 分鐘`;
    if (list.length) s += `；各家航空由準到不準：${list.map((g) => `${g.label} ${pct(g.onTimePct)}（${g.n} 班）`).join("、")}`;
    out.push(`${s}。`);
  }
  return out;
}

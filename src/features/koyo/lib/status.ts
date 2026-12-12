import { dayOfYear } from "@/features/sakura/lib/sakura";
import type { MD, Phenomenon, Station } from "@/features/koyo/lib/data";

// 「你去的那天，大概是什麼狀態」：把使用者的日期跟氣象廳平年日比。全部是平年（過去 30 年平均）的粗估，不是今年的預測。
// 官方只有「開花日」「滿開日」「紅（黃）葉日」「落葉日」四個日子；中間的「幾分開」「最好看的幾天」是本站用直線推算／沿用 /tools/sakura 的粗略抓法，不是官方說法。

export const dayOf = (v: MD) => dayOfYear(v);
const YEAR = 365;

/** 一個現象在這個站的關鍵日（秋天是紅／黃葉日，櫻花是開花日、滿開日），沒資料回 null */
export interface Span {
  kind: Phenomenon;
  /** 期間開始（開花日／紅葉日）與結束（滿開日／落葉日；沒有落葉日就等於開始） */
  start: number;
  end: number;
  /** 滿開日（只有櫻花） */
  full?: number;
  /** 本站粗估「最好看」的區間（含頭尾） */
  best: [number, number];
  /** 觀測的是代替品種（北海道部分地點）時的品種名 */
  alt?: string;
}

/** 秋天「最好看」＝紅（黃）葉日起，到「紅葉日到落葉日」前 4 成（本站粗估）；沒有落葉日就只算紅（黃）葉日當天起 5 天 */
const AUTUMN_BEST = 0.4;

export function spanOf(s: Station, kind: Phenomenon): Span | null {
  if (kind === "sakura") {
    if (!s.sakura) return null;
    const b = dayOf(s.sakura.bloom);
    const f = dayOf(s.sakura.full);
    // 沿用 /tools/sakura 的粗略抓法：滿開前 3 天到後 4 天
    return { kind, start: b, end: f, full: f, best: [f - 3, f + 4] };
  }
  const v = kind === "ichou" ? s.ichou : s.kaede;
  if (!v?.color) return null;
  const c = dayOf(v.color);
  const e = v.fall ? dayOf(v.fall) : c;
  const best: [number, number] = v.fall ? [c, c + Math.round((e - c) * AUTUMN_BEST)] : [c, c + 5];
  return { kind, start: c, end: e, best, alt: kind === "kaede" ? s.kaede?.alt : undefined };
}

export type Phase = "before" | "budding" | "best" | "falling" | "past" | "color-before" | "color-best" | "color-leaving" | "color-last" | "color-past";

export interface Status {
  kind: Phenomenon;
  phase: Phase;
  /** 跟關鍵日差幾天：櫻花＝你的日期減滿開日；秋天＝你的日期減紅（黃）葉日（負＝你比較早到） */
  diff: number;
  /** 一句話，不含城市名，例：「約滿開後 2 天，還在最好看的時候」 */
  text: string;
  /** 櫻花：粗估幾分開（1～8，滿開後不寫） */
  tenths?: number;
  /** 日期離「期間」多遠（天，期間內＝0）；拿來判斷要不要顯示、哪個現象最近 */
  gap: number;
}

const TREE = { ichou: "銀杏", kaede: "楓葉" } as const;
const COLOR = { ichou: "黃葉日", kaede: "紅葉日" } as const;

/** 粗估幾分開：把開花日當 1 分、滿開日當 8 分，中間直線推算（真實的開花不是直線，只是讓人有個概念） */
const tenthsAt = (day: number, b: number, f: number) => Math.min(8, Math.max(1, Math.round(1 + (7 * (day - b)) / Math.max(1, f - b))));

/** 「約幾分開」那一小句（2026-12-12，訪客實測：問大約幾分開，卻只回「滿開後 1 天」）。day 是 dayOfYear，b／f 是開花日、滿開日。
 *  開花前、滿開後 4 天之後（開始落花）回 null；滿開當天到滿開後 4 天寫「約 8 分～滿開」。一律標「估計」：直線推算，不是官方說法。 */
export function bloomEstimate(day: number, b: number, f: number): string | null {
  if (day < b || day > f + 4) return null;
  if (day >= f) return "約 8 分～滿開（估計）";
  return `約 ${tenthsAt(day, b, f)} 分開（估計）`;
}

/** 櫻花狀態。day 是 dayOfYear（用 dayOf 轉） */
function sakuraStatus(sp: Span, day: number): Status {
  const b = sp.start;
  const f = sp.full!;
  const diff = day - f;
  const gap = day < b ? b - day : day > f + 10 ? day - (f + 10) : 0;
  if (day < b) {
    const n = b - day;
    return { kind: "sakura", phase: "before", diff, gap, text: n <= 7 ? `還沒開花，平年再 ${n} 天才開（快了）` : `還沒開花，離平年開花日還有 ${n} 天` };
  }
  if (day < f - 3) {
    const tenths = tenthsAt(day, b, f);
    return { kind: "sakura", phase: "budding", diff, gap, tenths, text: `開花後 ${day - b} 天，${bloomEstimate(day, b, f)}，還沒到滿開（${f - day} 天後滿開）` };
  }
  if (day <= f + 4) {
    const tenths = day < f ? tenthsAt(day, b, f) : undefined;
    const est = bloomEstimate(day, b, f)!;
    const t = day === f ? `剛好是平年的滿開日，${est}` : day < f ? `滿開前 ${f - day} 天，${est}，已經很漂亮` : `滿開後 ${day - f} 天，${est}，還在最好看的時候，約 ${f + 5 - day} 天後開始落花`;
    return { kind: "sakura", phase: "best", diff, gap, tenths, text: t };
  }
  if (day <= f + 10) return { kind: "sakura", phase: "falling", diff, gap, text: `滿開後 ${day - f} 天，開始落花（花吹雪），樹上還有花` };
  return { kind: "sakura", phase: "past", diff, gap, text: `滿開後 ${day - f} 天，花期已過，多半已經落花` };
}

/** 銀杏、楓葉狀態：key＝紅（黃）葉日，end＝落葉日 */
function autumnStatus(sp: Span, day: number): Status {
  const k = sp.kind as "ichou" | "kaede";
  const c = sp.start;
  const e = sp.end;
  const diff = day - c;
  const name = COLOR[k];
  const tree = TREE[k];
  const hasFall = e > c;
  const gap = day < c ? c - day : hasFall && day > e ? day - e : !hasFall && day > c + 5 ? day - c - 5 : 0;
  if (day < c) {
    const n = c - day;
    return { kind: k, phase: "color-before", diff, gap, text: n <= 7 ? `還沒到${name}，平年再 ${n} 天（快了，葉子正在變色）` : `離平年的${name}還有 ${n} 天，${tree}大多還沒變色` };
  }
  if (!hasFall) return { kind: k, phase: day <= sp.best[1] ? "color-best" : "color-past", diff, gap, text: day === c ? `剛好是平年的${name}` : `已過${name} ${day - c} 天` };
  if (day <= sp.best[1]) return { kind: k, phase: "color-best", diff, gap, text: day === c ? `剛好是平年的${name}，${tree}大部分都變色了` : `${name}後 ${day - c} 天，${tree}正是最好看的時候` };
  if (day <= c + Math.round((e - c) * 0.8)) return { kind: k, phase: "color-leaving", diff, gap, text: `${name}後 ${day - c} 天，過了高峰，葉子開始往下掉` };
  if (day <= e) return { kind: k, phase: "color-last", diff, gap, text: `${name}後 ${day - c} 天，快掉光了（平年 ${e - day} 天後有 8 成落葉）` };
  return { kind: k, phase: "color-past", diff, gap, text: `已過平年的落葉日 ${day - e} 天，葉子多半掉光了` };
}

/** 日期跨年時（12 月底看 1 月開的沖繩、1 月初看去年 12 月的落葉）取離期間最近的那一年 */
export function statusOf(s: Station, kind: Phenomenon, day: number): Status | null {
  const sp = spanOf(s, kind);
  if (!sp) return null;
  const at = (d: number) => (kind === "sakura" ? sakuraStatus(sp, d) : autumnStatus(sp, d));
  return [day - YEAR, day, day + YEAR].map(at).reduce((a, b) => (b.gap < a.gap ? b : a));
}

/** 離期間太遠（超過這麼多天）的現象不在結論裡出現：例如 4 月初不用講銀杏。櫻花落花後 30 天、秋天葉子掉光後 30 天都還算「剛過」 */
export const RELEVANT_DAYS = 45;

export interface Verdict {
  /** 日期附近有的現象，由近到遠 */
  items: Status[];
  /** 查的是哪一天（dayOfYear） */
  day?: number;
  /** 都太遠時，下一個最近的現象（幾天後） */
  next?: { kind: Phenomenon; inDays: number; at: MD };
}

export const KINDS: Phenomenon[] = ["sakura", "ichou", "kaede"];
/** /tools/koyo 只看秋天的兩個 */
export const AUTUMN: Phenomenon[] = ["ichou", "kaede"];

export function verdictOf(s: Station, day: number, kinds: Phenomenon[] = KINDS): Verdict {
  const all = kinds.map((k) => statusOf(s, k, day)).filter((x): x is Status => !!x);
  const items = all.filter((x) => x.gap <= RELEVANT_DAYS).toSorted((a, b) => a.gap - b.gap);
  // 2026-12-12（訪客實測：京都 11 月下旬結論寫銀杏最盛、楓葉還沒紅只縮在小字，為紅葉來的人誤以為楓葉正盛）：
  // 兩個秋天現象都在時，楓葉永遠排第一（「紅葉」＝楓葉；銀杏是配角），不管誰離期間比較近
  const k = items.findIndex((x) => x.kind === "kaede");
  if (k > 0 && items[0]!.kind === "ichou") items.unshift(...items.splice(k, 1));
  if (items.length) return { items, day };
  let next: Verdict["next"];
  for (const k of kinds) {
    const sp = spanOf(s, k);
    if (!sp) continue;
    const key = k === "sakura" ? sp.best[0] : sp.start;
    const inDays = (key - day + YEAR) % YEAR;
    if (!next || inDays < next.inDays) next = { kind: k, inDays, at: fromDay(key) };
  }
  return { items: [], next, day };
}

export function fromDay(n: number): MD {
  const t = new Date(Date.UTC(2027, 0, 1 + n));
  return [t.getUTCMonth() + 1, t.getUTCDate()];
}

export const KIND_LABEL: Record<Phenomenon, string> = { sakura: "櫻花", ichou: "銀杏黃葉", kaede: "楓葉紅葉" };

/** 結論的第一句：選最接近的現象，寫成「你去的時候：東京的櫻花約滿開後 2 天」 */
export function headline(s: Station, v: Verdict): string {
  const first = v.items[0];
  if (!first) {
    if (!v.next) return `${s.zh}沒有這個日期附近的櫻花或紅葉資料`;
    return `這個日期不在${s.zh}的${v.next.kind === "sakura" ? "櫻花" : "紅葉"}季：最近的是${KIND_LABEL[v.next.kind]}，從你選的日期算起約 ${v.next.inDays} 天後（${v.next.at[0]}/${v.next.at[1]}）`;
  }
  if (first.kind === "kaede" || first.kind === "ichou") return autumnHeadline(s, v);
  return `你去的時候：${s.zh}的${KIND_LABEL[first.kind]}，${first.text}`;
}

/** 秋天的結論：楓葉的狀態先講、講白（「楓葉：還沒紅…；銀杏：正盛…」），銀杏接在後面，不讓「銀杏最盛」被讀成「紅葉最盛」。
 *  日期附近只有銀杏、但這個站有楓葉資料時，也補一句楓葉離多遠（例：楓葉還沒紅）。 */
export function autumnHeadline(s: Station, v: Verdict): string {
  const parts = v.items.filter((x) => x.kind !== "sakura").map((x) => ({ label: TREE[x.kind as "ichou" | "kaede"], text: x.text }));
  if (!parts.some((x) => x.label === "楓葉") && s.kaede?.color) {
    const st = v.day === undefined ? null : statusOf(s, "kaede", v.day);
    if (st) parts.unshift({ label: "楓葉", text: st.text });
  }
  parts.sort((a, b) => (a.label === "楓葉" ? -1 : b.label === "楓葉" ? 1 : 0));
  return `你去的時候：${s.zh}的${parts.map((x) => `${x.label}：${x.text}`).join("；")}`;
}

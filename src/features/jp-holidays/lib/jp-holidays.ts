// 日本國定假日・連假（2026-11-30）。照「國民の祝日に関する法律」算，不手維護清單，所以新的一年不用改程式。
// 依據：內閣府「國民の祝日について」。規則：
//   - 固定日：元日 1/1、建国記念の日 2/11、天皇誕生日 2/23、昭和の日 4/29、憲法記念日 5/3、みどりの日 5/4、こどもの日 5/5、山の日 8/11、文化の日 11/3、勤労感謝の日 11/23
//   - 第 N 個星期一：成人の日（1 月第 2）、海の日（7 月第 3）、敬老の日（9 月第 3）、スポーツの日（10 月第 2）
//   - 春分の日、秋分の日：法律只寫「春分日」「秋分日」，每年日期不同。這裡用 1980–2099 年有效的近似公式（國立天文台每年 2 月公布隔年）
//   - 振替休日（第 3 條第 2 項）：祝日在星期日 → 之後最近一個不是祝日的日子放假
//   - 国民の休日（第 3 條第 3 項）：前一天跟後一天都是祝日的平日放假（星期日、振替休日不算）
// 限制：支援 2022–2099 年。2019（改元）、2020～2021（東京奧運移動了海の日、スポーツの日、山の日）有特例，不算。
// 內閣府已公布 2026、2027 年的日期，測試用它對照（2026：5/6 振替、9/22 国民の休日；2027：3/22 振替）。

export type HolidayKind = "holiday" | "substitute" | "bridge";
export interface Holiday {
  /** YYYY-MM-DD */
  date: string;
  name: string;
  kind: HolidayKind;
}

export const MIN_YEAR = 2022;
export const MAX_YEAR = 2099;

const p2 = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`;
const toMs = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86400000;
/** 0＝日 … 6＝六 */
export const weekdayOf = (date: string) => new Date(toMs(date)).getUTCDay();
export const WEEKDAY_ZH = ["日", "一", "二", "三", "四", "五", "六"];
export const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** YYYY-MM-DD → "Jan 1"（英文版畫面用） */
export const monthDayEn = (date: string) => `${MONTH_EN[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;

/** 祝日名稱（日文）→ 英文（英文版畫面用）；沒對到的原樣回 */
const NAME_EN: Record<string, string> = {
  元日: "New Year's Day",
  成人の日: "Coming of Age Day",
  建国記念の日: "National Foundation Day",
  天皇誕生日: "Emperor's Birthday",
  春分の日: "Vernal Equinox Day",
  昭和の日: "Showa Day",
  憲法記念日: "Constitution Memorial Day",
  みどりの日: "Greenery Day",
  こどもの日: "Children's Day",
  海の日: "Marine Day",
  山の日: "Mountain Day",
  敬老の日: "Respect for the Aged Day",
  秋分の日: "Autumnal Equinox Day",
  スポーツの日: "Sports Day",
  文化の日: "Culture Day",
  勤労感謝の日: "Labor Thanksgiving Day",
  振替休日: "Substitute holiday",
  国民の休日: "Citizens' holiday",
  "年末年始（官廳休息）": "New Year break (government offices closed)",
};
export const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];
/** YYYY-MM-DD → "1月1日"（日文版畫面用） */
export const monthDayJa = (date: string) => `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;
/** 祝日名稱（日文原名）→ 日文版畫面用：中文字串「年末年始（官廳休息）」だけ日本語に直す（祝日名はもともと日本語） */
export const holidayNameJa = (name: string) => (name === "年末年始（官廳休息）" ? "年末年始（官公庁は休み）" : name);
export const holidayNameEn = (name: string) => NAME_EN[name] ?? name;
export const addDays = (date: string, n: number) => fromMs(toMs(date) + n * DAY);

/** 某月的第 n 個星期一 */
function nthMonday(y: number, m: number, n: number): number {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return 1 + ((8 - first) % 7) + (n - 1) * 7;
}
const springEquinox = (y: number) => Math.floor(20.8431 + 0.242194 * (y - 1980)) - Math.floor((y - 1980) / 4);
const autumnEquinox = (y: number) => Math.floor(23.2488 + 0.242194 * (y - 1980)) - Math.floor((y - 1980) / 4);

function baseHolidays(y: number): Holiday[] {
  const h = (m: number, d: number, name: string): Holiday => ({ date: iso(y, m, d), name, kind: "holiday" });
  return [
    h(1, 1, "元日"),
    h(1, nthMonday(y, 1, 2), "成人の日"),
    h(2, 11, "建国記念の日"),
    h(2, 23, "天皇誕生日"),
    h(3, springEquinox(y), "春分の日"),
    h(4, 29, "昭和の日"),
    h(5, 3, "憲法記念日"),
    h(5, 4, "みどりの日"),
    h(5, 5, "こどもの日"),
    h(7, nthMonday(y, 7, 3), "海の日"),
    h(8, 11, "山の日"),
    h(9, nthMonday(y, 9, 3), "敬老の日"),
    h(9, autumnEquinox(y), "秋分の日"),
    h(10, nthMonday(y, 10, 2), "スポーツの日"),
    h(11, 3, "文化の日"),
    h(11, 23, "勤労感謝の日"),
  ];
}

/** 一整年的休假日（含振替休日、国民の休日），照日期排序。內部用，年份不檢查 */
function compute(y: number): Holiday[] {
  const base = baseHolidays(y);
  const set = new Set(base.map((x) => x.date));
  const out: Holiday[] = [...base];
  // 振替休日：星期日的祝日 → 往後找第一個不是祝日的日子
  for (const x of base) {
    if (weekdayOf(x.date) !== 0) continue;
    let d = addDays(x.date, 1);
    while (set.has(d)) d = addDays(d, 1);
    set.add(d);
    out.push({ date: d, name: "振替休日", kind: "substitute" });
  }
  // 国民の休日：前後都是祝日（基本祝日）的平日；星期日跟振替休日不算
  const baseDates = new Set(base.map((x) => x.date));
  for (let d = iso(y, 1, 2); d < iso(y, 12, 31); d = addDays(d, 1)) {
    if (set.has(d) || weekdayOf(d) === 0) continue;
    if (baseDates.has(addDays(d, -1)) && baseDates.has(addDays(d, 1))) {
      set.add(d);
      out.push({ date: d, name: "国民の休日", kind: "bridge" });
    }
  }
  return out.toSorted((a, b) => a.date.localeCompare(b.date));
}

export const supportedYear = (y: number) => Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR;

export type YearInput = { kind: "ok"; year: number } | { kind: "partial" } | { kind: "out" };
/**
 * 年份欄的輸入解析（2026-12-12）：輸入中途（打到 "2"、"20"）不是錯，不能立刻當成不支援而跳回舊值——
 * 以前就是這樣，打 2028 時第一個字 "2" 被判不支援，欄位被改回 2027。
 * 只留數字、最多 4 碼；4 碼才判斷範圍；少於 4 碼回 partial（失焦時才提示）；空字串也是 partial。
 */
export function parseYearInput(raw: string): YearInput {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 4) return { kind: "partial" };
  const y = Number(digits);
  return supportedYear(y) ? { kind: "ok", year: y } : { kind: "out" };
}

export function holidaysOfYear(y: number): Holiday[] {
  if (!supportedYear(y)) throw new RangeError(`只支援 ${MIN_YEAR}–${MAX_YEAR} 年`);
  return compute(y);
}

export interface LongWeekend {
  start: string;
  end: string;
  days: number;
  /** 這段連假裡的祝日名稱（照日期，振替休日、国民の休日也列） */
  names: string[];
  /** 包含年末年始（12/29～1/3，官廳休息、多數公司跟著放；不是國定假日） */
  yearEnd: boolean;
}

/** 這一年的連假：連續 3 天以上的休息日（星期六日＋祝日＋年末年始 12/29～1/3）。跨年的算在起點那年 */
export function longWeekends(y: number): LongWeekend[] {
  if (!supportedYear(y)) throw new RangeError(`只支援 ${MIN_YEAR}–${MAX_YEAR} 年`);
  const map = new Map<string, Holiday>();
  for (const yy of [y - 1, y, y + 1]) for (const h of compute(yy)) map.set(h.date, h);
  // 年末年始（12/29～1/3）不是國定假日，但官廳（行政機関の休日に関する法律）休息、多數公司跟著放，旅行規劃上要算進連假
  const closure = (d: string) => d.slice(5) >= "12-29" || d.slice(5) <= "01-03";
  const off = (d: string) => [0, 6].includes(weekdayOf(d)) || map.has(d) || closure(d);
  const out: LongWeekend[] = [];
  let d = iso(y, 1, 1);
  const last = iso(y, 12, 31);
  // 從 y-1 年 12/31 往前退到非休息日，才不會把跨年的連假從中間切開
  while (off(addDays(d, -1))) d = addDays(d, -1);
  while (d <= last) {
    if (!off(d)) {
      d = addDays(d, 1);
      continue;
    }
    let end = d;
    while (off(addDays(end, 1))) end = addDays(end, 1);
    const days = (toMs(end) - toMs(d)) / DAY + 1;
    if (days >= 3 && d.slice(0, 4) === String(y)) {
      const names: string[] = [];
      let yearEnd = false;
      for (let x = d; x <= end; x = addDays(x, 1)) {
        const h = map.get(x);
        if (h) names.push(h.name);
        if (closure(x) && !yearEnd) {
          yearEnd = true;
          names.push("年末年始（官廳休息）");
        }
      }
      out.push({ start: d, end, days, names, yearEnd });
    }
    d = addDays(end, 1);
  }
  return out;
}

/** 從 from（YYYY-MM-DD，含當天）起，下一個休假日；找不到（2099 年底之後）回 null */
export function nextHoliday(from: string): { holiday: Holiday; daysAway: number } | null {
  const y = Number(from.slice(0, 4));
  for (const yy of [y, y + 1]) {
    if (!supportedYear(yy)) continue;
    const h = compute(yy).find((x) => x.date >= from);
    if (h) return { holiday: h, daysAway: (toMs(h.date) - toMs(from)) / DAY };
  }
  return null;
}

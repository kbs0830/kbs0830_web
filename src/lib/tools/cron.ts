// Cron 表達式解讀（2026-11-30）：標準 5 欄（分 時 日 月 週）＋常見巨集（@daily 等），翻成白話、列出接下來幾次執行時間。
// 支援：* 、*/n、a-b、a-b/n、a/n、逗號清單、月份／星期的英文縮寫（JAN、MON）、週日可寫 0 或 7、? 當 *。
// 日跟週都有限制時，照 Vixie cron 的慣例是「其中一個符合就執行」（OR），不是兩個都要符合。
// 時區只放沒有夏令時間的（UTC、台北、東京），這樣「牆上時間」跟 UTC 的換算是固定偏移，不用處理夏令切換。

// 英文版（2026-12-02）：parseCron／describeCron 多一個 lang 參數（預設中文），錯誤訊息跟白話說明換成英文；其餘邏輯共用
export type CronLang = "zh" | "en";

export interface CronSpec {
  minutes: number[];
  hours: number[];
  dom: number[];
  months: number[];
  dow: number[];
  raw: { minutes: string; hours: string; dom: string; months: string; dow: string };
  domStar: boolean;
  dowStar: boolean;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

export const ZONE_OFFSETS = [
  { id: "Asia/Taipei", label: "台北（UTC+8）", labelEn: "Taipei (UTC+8)", minutes: 480 },
  { id: "Asia/Tokyo", label: "東京／福岡（UTC+9）", labelEn: "Tokyo / Fukuoka (UTC+9)", minutes: 540 },
  { id: "UTC", label: "UTC", labelEn: "UTC", minutes: 0 },
] as const;

function parseField(src: string, min: number, max: number, names?: string[], nameBase = 0, en = false): number[] {
  const out = new Set<number>();
  for (const part of src.split(",")) {
    if (part === "") throw new Error(en ? "Nothing after the comma" : "逗號後面是空的");
    const [rangeStr, stepStr, extra] = part.split("/");
    if (extra !== undefined) throw new Error(en ? `"${part}" has two slashes` : `「${part}」有兩個斜線`);
    let step = 1;
    if (stepStr !== undefined) {
      if (!/^\d+$/.test(stepStr) || Number(stepStr) < 1) throw new Error(en ? `Step "${stepStr}" must be an integer of 1 or more` : `步進「${stepStr}」要是 1 以上的整數`);
      step = Number(stepStr);
    }
    const num = (s: string): number => {
      if (/^\d+$/.test(s)) return Number(s);
      const i = names?.indexOf(s.toUpperCase()) ?? -1;
      if (i >= 0) return i + nameBase;
      throw new Error(en ? `Can't read "${s}"` : `看不懂「${s}」`);
    };
    let lo: number;
    let hi: number;
    if (rangeStr === "*" || rangeStr === "?") {
      lo = min;
      hi = max;
    } else if (rangeStr.includes("-")) {
      const [a, b, more] = rangeStr.split("-");
      if (more !== undefined || a === "" || b === "") throw new Error(en ? `Range "${rangeStr}" is malformed` : `範圍「${rangeStr}」寫法不對`);
      lo = num(a);
      hi = num(b);
      if (lo > hi) throw new Error(en ? `Range "${rangeStr}" starts higher than it ends` : `範圍「${rangeStr}」前面比後面大`);
    } else {
      lo = num(rangeStr);
      hi = stepStr !== undefined ? max : lo; // 5/10 = 從 5 開始每 10
    }
    // 週日可以寫 7（只有星期欄 max 是 7 的時候會走到這）
    if (lo < min || hi > max) throw new Error(en ? `"${part}" is outside ${min}–${max}` : `「${part}」超出範圍 ${min}–${max}`);
    for (let v = lo; v <= hi; v += step) out.add(v);
  }
  return [...out].toSorted((a, b) => a - b);
}

export function parseCron(input: string, lang: CronLang = "zh"): CronSpec {
  const en = lang === "en";
  const text = input.trim().replace(/\s+/g, " ");
  if (!text) throw new Error(en ? "Enter a cron expression" : "請輸入 cron 表達式");
  const expr = MACROS[text.toLowerCase()] ?? text;
  if (text.startsWith("@") && !MACROS[text.toLowerCase()]) throw new Error(en ? `"${text}" isn't supported (supported: @yearly, @monthly, @weekly, @daily, @hourly)` : `不支援「${text}」（支援 @yearly、@monthly、@weekly、@daily、@hourly）`);
  const f = expr.split(" ");
  if (f.length !== 5) throw new Error(en ? `Expected 5 fields (minute hour day month weekday), got ${f.length}` : `要 5 個欄位（分 時 日 月 週），你寫了 ${f.length} 個`);
  const wrap = (label: string, fn: () => number[]) => {
    try {
      return fn();
    } catch (e) {
      throw new Error(`${label}${en ? ": " : "："}${(e as Error).message}`);
    }
  };
  const dowRaw = wrap(en ? "Weekday" : "星期", () => parseField(f[4], 0, 7, DAYS, 0, en));
  const dow = [...new Set(dowRaw.map((d) => d % 7))].toSorted((a, b) => a - b); // 7 → 0
  return {
    minutes: wrap(en ? "Minute" : "分鐘", () => parseField(f[0], 0, 59, undefined, 0, en)),
    hours: wrap(en ? "Hour" : "小時", () => parseField(f[1], 0, 23, undefined, 0, en)),
    dom: wrap(en ? "Day" : "日", () => parseField(f[2], 1, 31, undefined, 0, en)),
    months: wrap(en ? "Month" : "月", () => parseField(f[3], 1, 12, MONTHS, 1, en)),
    dow,
    raw: { minutes: f[0], hours: f[1], dom: f[2], months: f[3], dow: f[4] },
    domStar: f[2] === "*" || f[2] === "?",
    dowStar: f[4] === "*" || f[4] === "?",
  };
}

const dayMatches = (s: CronSpec, date: Date): boolean => {
  const inDom = s.dom.includes(date.getUTCDate());
  const inDow = s.dow.includes(date.getUTCDay());
  if (s.domStar && s.dowStar) return true;
  if (s.domStar) return inDow;
  if (s.dowStar) return inDom;
  return inDom || inDow; // 兩邊都有限制：任一符合
};

/** 接下來 count 次執行時間（ms）。offsetMinutes 是時區比 UTC 快幾分鐘（固定偏移）。找不到（例如 2/31）回傳少於 count 個 */
export function nextRuns(s: CronSpec, fromMs: number, offsetMinutes: number, count: number): number[] {
  const out: number[] = [];
  const startWall = Math.floor(fromMs / 60000) * 60000 + 60000 + offsetMinutes * 60000; // 下一分鐘的「牆上時間」（當 UTC 欄位用）
  const day0 = Math.floor(startWall / 86400000) * 86400000;
  for (let d = 0; d < 366 * 8 && out.length < count; d++) {
    const dayStart = day0 + d * 86400000;
    const date = new Date(dayStart);
    if (!s.months.includes(date.getUTCMonth() + 1) || !dayMatches(s, date)) continue;
    for (const h of s.hours) {
      for (const m of s.minutes) {
        const wall = dayStart + h * 3600000 + m * 60000;
        if (wall >= startWall) {
          out.push(wall - offsetMinutes * 60000);
          if (out.length >= count) return out;
        }
      }
    }
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

/** [1,2,3,5] → "1–3、5" */
function compress(nums: number[], fmt: (n: number) => string, rangeMin = 3, to = "至", sep = "、"): string {
  const parts: string[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    if (j - i + 1 >= rangeMin) parts.push(`${fmt(nums[i])}${to}${fmt(nums[j])}`);
    else for (let k = i; k <= j; k++) parts.push(fmt(nums[k]));
    i = j + 1;
  }
  return parts.join(sep);
}

const MONTH_NAMES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY_NAMES_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** 白話說明（英文版） */
function describeCronEn(s: CronSpec): string {
  const { minutes: mi, hours: hr, raw } = s;
  const minStar = mi.length === 60;
  const hourStar = hr.length === 24;
  const stepOf = (r: string) => /^\*\/(\d+)$/.exec(r)?.[1];
  const list = (nums: number[], fmt: (n: number) => string, min = 3) => compress(nums, fmt, min, " through ", ", ");

  let time: string;
  let perHour = false;
  if (minStar && hourStar) {
    time = "every minute";
    perHour = true;
  } else if (hourStar && stepOf(raw.minutes)) {
    time = `every ${stepOf(raw.minutes)} minutes`;
    perHour = true;
  } else if (hourStar) {
    time = mi.length === 1 ? `at minute ${mi[0]} of every hour` : `at minutes ${mi.join(", ")} of every hour`;
    perHour = true;
  } else if (stepOf(raw.hours) && mi.length === 1) {
    time = `every ${stepOf(raw.hours)} hours (at minute ${mi[0]})`;
    perHour = true;
  } else if (hr.length * mi.length <= 6) {
    time = `at ${hr.flatMap((h) => mi.map((m) => `${pad(h)}:${pad(m)}`)).join(", ")}`;
  } else {
    time = `${hr.length * mi.length} times a day (between ${pad(hr[0])}:${pad(mi[0])} and ${pad(hr.at(-1)!)}:${pad(mi.at(-1)!)})`;
    perHour = true;
  }

  const monText = s.months.length === 12 ? "" : `in ${list(s.months, (n) => MONTH_NAMES_EN[n - 1])}`;
  const domText = s.domStar ? "" : `on day ${list(s.dom, (n) => `${n}`, 4)} of the month`;
  const dowText = s.dowStar ? "" : `on ${list(s.dow, (n) => DAY_NAMES_EN[n])}`;
  let day: string;
  if (domText && dowText) day = `${domText}, or ${dowText}${monText ? `, ${monText}` : ""}`;
  else if (domText) day = monText ? `${domText}, ${monText}` : domText;
  else if (dowText) day = monText ? `${dowText}, ${monText}` : dowText;
  else day = monText ? `every day, ${monText}` : perHour ? "" : "every day";

  const text = [time, day].filter(Boolean).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 白話說明 */
export function describeCron(s: CronSpec, lang: CronLang = "zh"): string {
  if (lang === "en") return describeCronEn(s);
  const { minutes: mi, hours: hr, raw } = s;
  const minStar = mi.length === 60;
  const hourStar = hr.length === 24;
  const stepOf = (r: string) => /^\*\/(\d+)$/.exec(r)?.[1];

  // 時間
  let time: string;
  let perHour = false; // 時間本身已經是「每幾分鐘／每小時」，前面不用再加「每天」
  if (minStar && hourStar) {
    time = "每分鐘";
    perHour = true;
  } else if (hourStar && stepOf(raw.minutes)) {
    time = `每 ${stepOf(raw.minutes)} 分鐘`;
    perHour = true;
  } else if (hourStar) {
    time = mi.length === 1 ? `每小時的第 ${mi[0]} 分` : `每小時的第 ${mi.join("、")} 分`;
    perHour = true;
  } else if (stepOf(raw.hours) && mi.length === 1) {
    time = `每 ${stepOf(raw.hours)} 小時（第 ${mi[0]} 分）`;
    perHour = true;
  } else if (hr.length * mi.length <= 6) {
    time = hr.flatMap((h) => mi.map((m) => `${pad(h)}:${pad(m)}`)).join("、");
  } else {
    time = `每天 ${hr.length * mi.length} 次（${pad(hr[0])}:${pad(mi[0])} 到 ${pad(hr.at(-1)!)}:${pad(mi.at(-1)!)} 之間）`;
    perHour = true;
  }

  // 日期
  const monText = s.months.length === 12 ? "" : `${compress(s.months, (n) => `${n}`)} 月`;
  const domText = s.domStar ? "" : `${compress(s.dom, (n) => `${n}`, 4)} 日`;
  const dowText = s.dowStar ? "" : `週${compress(s.dow, (n) => WEEK[n])}`;
  let day: string;
  if (domText && dowText) day = `${monText ? `${monText}的` : "每月的"}${domText}，或${monText ? "" : "每週"}${dowText}`;
  else if (domText) day = monText ? `${monText} ${domText}` : `每月 ${domText}`;
  else if (dowText) day = monText ? `${monText}的${dowText}` : dowText;
  else day = monText ? `${monText}每天` : perHour ? "" : "每天";

  return [day, time].filter(Boolean).join(" ");
}

export const CRON_PRESETS = [
  { label: "每 5 分鐘", labelEn: "Every 5 minutes", expr: "*/5 * * * *" },
  { label: "每小時整點", labelEn: "Hourly, on the hour", expr: "0 * * * *" },
  { label: "每天凌晨 2:30", labelEn: "Daily at 2:30 AM", expr: "30 2 * * *" },
  { label: "平日早上 9 點", labelEn: "Weekdays at 9 AM", expr: "0 9 * * 1-5" },
  { label: "每週日午夜", labelEn: "Sunday midnight", expr: "0 0 * * 0" },
  { label: "每月 1 號", labelEn: "1st of every month", expr: "0 0 1 * *" },
  { label: "每年 1/1", labelEn: "Every Jan 1", expr: "@yearly" },
];

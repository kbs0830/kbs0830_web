// 畫面上的數字、日期格式（2026-11-25 整理：NumberFormat 原本 14 個檔案各 new 一個，月/日、時:分 也各寫一份）。
// 伺服器、瀏覽器都能用（沒有 Node 專用的東西）。

/** 千分位：1234 → "1,234"。用法 nf.format(n) */
export const nf = new Intl.NumberFormat("en-US");

/** "2026-11-05" → "11/5" */
export const monthDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

// 台灣時間一律用這幾個（2026-11-30 再整理：status、頁尾、雷達、後台原本還有 9 個各自 new 的 DateTimeFormat）。
// 用 hourCycle "h23" 不用 hour12:false——後者在部分瀏覽器午夜會顯示 24:05（4bcca95 雷達直播踩過）。
const TZ = "Asia/Taipei";
// 空白一律換成一般空格（2026-11-30）：Node 26 的 ICU 78 把 zh-TW「11/30 22:38」中間排成窄空格 U+2009，Chrome 158 是一般空格。
// 伺服器先畫、瀏覽器再畫的元件（後台 /admin/blog 的草稿時間）文字對不上 → React #418 hydration 失敗、整頁丟掉重畫。
// 每個 ICU 版本、瀏覽器挑的空白不一樣（U+2009、U+202F、U+00A0 都出現過），全部換掉兩邊才會一樣
const plain = (fmt: Intl.DateTimeFormat) => (t: string | number) => fmt.format(new Date(t)).replace(/\s/gu, " ");
/** ISO／毫秒 → 台灣時間 "14:05" */
export const twClock = plain(new Intl.DateTimeFormat("zh-TW", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));

/** ISO／毫秒 → 台灣時間 "14:05:09" */
export const twClockSec = plain(new Intl.DateTimeFormat("zh-TW", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }));

/** ISO／毫秒 → 台灣時間 "11/25 14:05" */
export const twDateTime = plain(new Intl.DateTimeFormat("zh-TW", { timeZone: TZ, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));

/** ISO／毫秒 → 台灣日期加星期 "11月30日 星期日"（維運看板用） */
export const twDay = plain(new Intl.DateTimeFormat("zh-TW", { timeZone: TZ, month: "long", day: "numeric", weekday: "long" }));

/** ISO／毫秒 → 台灣時間 "2026-11-25 14:05"（sv-SE 的格式剛好是 ISO 樣子） */
export const twStamp = plain(new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));

/** ISO／毫秒 → 台灣日期 "2026-11-25"（sv-SE 的格式剛好是 ISO 樣子；不要自己加 8 小時） */
export const twYmd = plain(new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }));

const twMonthFmt = new Intl.DateTimeFormat("en", { timeZone: TZ, month: "numeric" });
/** ISO／毫秒 → 台灣的月份數字 1～12 */
export const twMonth = (t: string | number | Date) => Number(twMonthFmt.format(new Date(t)));

const twHourFmt = new Intl.DateTimeFormat("en", { timeZone: TZ, hour: "numeric", hourCycle: "h23" });
/** ISO／毫秒 → 台灣的幾點 0～23（不要自己加 8 小時） */
export const twHour = (t: string | number | Date) => Number(twHourFmt.format(new Date(t))) % 24;

const twWeekMinFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** ISO／毫秒 → 台灣的星期（0＝週一）與當天第幾分鐘 */
export function twWeekMinute(t: string | number | Date): { day: number; min: number } {
  const p = twWeekMinFmt.formatToParts(new Date(t));
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return { day: WEEKDAYS.indexOf(get("weekday")), min: Number(get("hour")) * 60 + Number(get("minute")) };
}

// 任意時區（台灣以外：福岡、機場看板、時區換算工具）。2026-12-09 從 5 個檔各自 new 的 DateTimeFormat 合併；
// 每個時區只建一次格式器（new Intl.DateTimeFormat 很慢，原本有的每次呼叫都 new）。時區名稱不對會丟 RangeError（跟原本一樣）。
const zoneFmts = new Map<string, Intl.DateTimeFormat>();
const zoneFmt = (tz: string) => {
  let f = zoneFmts.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    zoneFmts.set(tz, f);
  }
  return f;
};
export type ZoneParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
/** 某個瞬間在某時區的年月日時分秒（數字） */
export function zoneParts(t: string | number | Date, tz: string): ZoneParts {
  const p: Record<string, number> = {};
  for (const x of zoneFmt(tz).formatToParts(new Date(t))) if (x.type !== "literal") p[x.type] = Number(x.value);
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second };
}
/** 補零成兩位數（全站只有這一份） */
export const p2 = (n: number) => String(n).padStart(2, "0");
/** 某時區的 "HH:mm"（24 小時制） */
export const zoneClock = (t: string | number | Date, tz: string) => {
  const p = zoneParts(t, tz);
  return `${p2(p.hour)}:${p2(p.minute)}`;
};
/** 某時區的 "YYYY-MM-DD HH:mm:ss"；sec＝false 時到分鐘、日期與時間之間用 T（"YYYY-MM-DDTHH:mm"，給 <input type="datetime-local">） */
export function zoneStamp(t: string | number | Date, tz: string, sec = true): string {
  const p = zoneParts(t, tz);
  const ymd = `${String(p.year).padStart(4, "0")}-${p2(p.month)}-${p2(p.day)}`;
  return sec ? `${ymd} ${p2(p.hour)}:${p2(p.minute)}:${p2(p.second)}` : `${ymd}T${p2(p.hour)}:${p2(p.minute)}`;
}

const monthFmt = { long: new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }), short: new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }) };
/** 月份 1～12 → 英文月名 "December"（long）／"Dec"（short） */
export const monthNameEn = (m: number, width: "long" | "short" = "long") => monthFmt[width].format(Date.UTC(2000, m - 1, 1));

// 經過／剩下的時間（2026-12-01，新技術第四輪 C1）：原本 colophon、status、終端機、雷達輪播各寫一份「X 天 Y 小時」。
// 只留最大的兩個單位；Intl.DurationFormat 會省掉 0 的單位（「2 天 0 小時」→「2 天」）。Node 26、Chromium 159、WebKit 27 輸出逐字相同。
// Chrome 128／Safari 16.3 以前沒有 DurationFormat：模組載入時不能直接 new（整個 format.ts 會丟錯），沒有就退回手寫，字一樣
const durationFmt = typeof Intl.DurationFormat === "function" ? new Intl.DurationFormat("zh-TW", { style: "short" }) : null;
const DURATION_UNIT = { days: "天", hours: "小時", minutes: "分鐘" } as const;
/** 秒數 → "3 天 5 小時"／"2 小時 15 分鐘"／"8 分鐘"（不到 1 分鐘是 "0 分鐘"）。fmt 只給測試換成 null 測退路 */
export function durationText(seconds: number, fmt: Intl.DurationFormat | null = durationFmt): string {
  const s = Math.max(0, Math.floor(seconds));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const parts: Partial<Record<keyof typeof DURATION_UNIT, number>> = days ? { days, hours } : hours ? { hours, minutes } : { minutes };
  if (fmt && s >= 60) return fmt.format(parts).replace(/\s/gu, " ");
  const text = Object.entries(parts)
    .filter(([, v]) => v)
    .map(([k, v]) => `${v} ${DURATION_UNIT[k as keyof typeof DURATION_UNIT]}`)
    .join(" ");
  return text || "0 分鐘";
}

/**
 * 英文版（/en/colophon，2026-12-01）：秒數 → "3 days 5 hours"／"2 hours 15 minutes"／"8 minutes"，不到 1 分鐘是 "under a minute"。
 * 手寫、不用 Intl.DurationFormat：英文的輸出各版本 ICU 標點不一樣（"3 days, 5 hr"），而且不到 1 分鐘時上面那支會退到中文的「0 分鐘」
 */
export function durationTextEn(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const unit = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : "");
  const days = unit(Math.floor(s / 86400), "day");
  const hours = unit(Math.floor((s % 86400) / 3600), "hour");
  const minutes = unit(Math.floor((s % 3600) / 60), "minute");
  const parts = days ? [days, hours] : hours ? [hours, minutes] : [minutes];
  return parts.filter(Boolean).join(" ") || "under a minute";
}

const regionNames = new Intl.DisplayNames(["zh-TW"], { type: "region" });
const regionNamesEn = new Intl.DisplayNames(["en"], { type: "region" });
const regionNamesJa = new Intl.DisplayNames(["ja"], { type: "region" });
/** 國碼 → 中文國名（"TW" → "台灣"）。不是兩個大寫英文字母、或 Intl 不認得就回原字串——
 *  Intl.DisplayNames.of() 遇到格式不對的代碼會丟 RangeError，整頁就掛了（2026-11-25 安全檢查） */
export function regionName(code: string, locale: "zh-Hant" | "en" | "ja" = "zh-Hant"): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return (locale === "en" ? regionNamesEn : locale === "ja" ? regionNamesJa : regionNames).of(code) ?? code;
  } catch {
    return code;
  }
}

/** 「12 分鐘前」「3 小時前」「2 天前」；英文 12 min ago、日文 12 分前（2026-12-08 首頁證據列的「上次部署」；負數＝時鐘偏差，當作剛剛） */
export function agoText(ms: number, locale: "zh-Hant" | "en" | "ja"): string {
  const min = Math.max(0, Math.floor(ms / 60000));
  const en = locale === "en";
  const ja = locale === "ja";
  if (min < 1) return ja ? "たった今" : en ? "just now" : "剛剛";
  if (min < 60) return ja ? `${min} 分前` : en ? `${min} min ago` : `${min} 分鐘前`;
  const h = Math.floor(min / 60);
  if (h < 24) return ja ? `${h} 時間前` : en ? `${h} h ago` : `${h} 小時前`;
  const d = Math.floor(h / 24);
  return ja ? `${d} 日前` : en ? `${d} d ago` : `${d} 天前`;
}

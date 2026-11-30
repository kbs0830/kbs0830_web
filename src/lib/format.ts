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

const regionNames = new Intl.DisplayNames(["zh-TW"], { type: "region" });
/** 國碼 → 中文國名（"TW" → "台灣"）。不是兩個大寫英文字母、或 Intl 不認得就回原字串——
 *  Intl.DisplayNames.of() 遇到格式不對的代碼會丟 RangeError，整頁就掛了（2026-11-25 安全檢查） */
export function regionName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

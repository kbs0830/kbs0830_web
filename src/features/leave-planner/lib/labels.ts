// 請假攻略的文字與日期格式（中文／英文）。英文頁不能有漢字（e2e/i18n.spec.ts），所以日本祝日名、台灣節日名都有英文對照。
import { WEEKDAY_EN, WEEKDAY_ZH, holidayNameEn, monthDayEn, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import type { Locale } from "@/shared/i18n/config";
import { TW_NAME_EN } from "@/features/leave-planner/lib/tw-calendar";
import type { JpKind, Rating } from "@/features/leave-planner/lib/planner";

export type Lang = "zh" | "en";
export const langOf = (locale: Locale): Lang => (locale === "en" ? "en" : "zh");

const mdZh = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
export const md = (lang: Lang, d: string) => (lang === "en" ? monthDayEn(d) : mdZh(d));
export const wd = (lang: Lang, d: string) => (lang === "en" ? WEEKDAY_EN[weekdayOf(d)] : `週${WEEKDAY_ZH[weekdayOf(d)]}`);
/** 2/4（四）／Feb 4 (Thu)；跨年時帶年份 */
export const mdw = (lang: Lang, d: string, withYear = false) => {
  const y = withYear ? (lang === "en" ? `${d.slice(0, 4)} ` : `${d.slice(0, 4)}/`) : "";
  return lang === "en" ? `${y}${md(lang, d)} (${wd(lang, d)})` : `${y}${md(lang, d)}（${wd(lang, d).slice(1)}）`;
};
export const range = (lang: Lang, a: string, b: string) => {
  const cross = a.slice(0, 4) !== b.slice(0, 4);
  return `${mdw(lang, a, cross)} → ${mdw(lang, b, cross)}`;
};

export const twName = (lang: Lang, name: string) => (lang === "en" ? (TW_NAME_EN[name] ?? name) : name);
export const jpName = (lang: Lang, name: string) => (lang === "en" ? holidayNameEn(name) : name);
export const list = (lang: Lang, items: string[]) => items.join(lang === "en" ? ", " : "、");

export const KIND_LABEL: Record<Lang, Record<JpKind, string>> = {
  zh: { yearend: "年末年始（12/29～1/3）", gw: "黃金週（4/29～5/5）", obon: "お盆（8/13～16）", silver: "シルバーウィーク（敬老の日～秋分の日）", long: "一般三連休" },
  en: { yearend: "New Year break (Dec 29–Jan 3)", gw: "Golden Week (Apr 29–May 5)", obon: "Obon (Aug 13–16)", silver: "Silver Week", long: "Regular long weekend" },
};
export const KIND_SHORT: Record<Lang, Record<JpKind, string>> = {
  zh: { yearend: "年末年始", gw: "黃金週", obon: "お盆", silver: "銀色週", long: "三連休" },
  en: { yearend: "New Year", gw: "Golden Week", obon: "Obon", silver: "Silver Week", long: "Long weekend" },
};

export const RATING: Record<Lang, Record<Rating, { name: string; note: string }>> = {
  zh: {
    go: { name: "推薦", note: "日本沒有連假，人潮較少" },
    ok: { name: "普通", note: "跟日本的連休有部分重疊" },
    avoid: { name: "避開", note: "撞上日本的連假人潮期" },
  },
  en: {
    go: { name: "Go", note: "No Japanese holiday crowds" },
    ok: { name: "So-so", note: "Partly overlaps a Japanese long weekend" },
    avoid: { name: "Avoid", note: "Hits a Japanese holiday rush" },
  },
};

export const RATING_RANK: Record<Rating, number> = { go: 0, ok: 1, avoid: 2 };

/** 畫面文字（不含元件裡跟資料綁在一起的句子） */
export const T = {
  zh: {
    year: "年份",
    yearOpt: (y: number) => (y === 2026 ? "2026 剩餘" : String(y)),
    leave: "我想請幾天假",
    leaveOpt: (n: number) => (n === 0 ? "不請" : `${n} 天`),
    sortDays: "連休天數",
    sortDate: "日期",
    sortCrowd: "日本人潮",
    daysAsc: "短 → 長",
    daysDesc: "長 → 短",
    dateAsc: "早 → 晚",
    dateDesc: "晚 → 早",
    crowdAsc: "人少 → 人多",
    crowdDesc: "人多 → 人少",
    daysUnit: (n: number) => `${n} 天`,
    leaveUnit: (n: number) => (n === 0 ? "不用請假" : `請 ${n} 天假`),
    gain: (g: number) => `多放 ${g} 天`,
    spare: (n: number) => `還剩 ${n} 天假沒用到，可以接在前後再多放。`,
    open: "2028 年的辦公日曆尚未公告（預計 2027-06-30 前），這段最後幾天只先算週末。",
    none: "這個條件下沒有請滿這麼多天的方案。換個年份或換個天數看看。",
    freeTitle: "不用請假的連休",
    freeNote: "這幾段不用請假、不佔你的假，另外列在這裡；上面是把你要請的假用上去的方案。",
    legend: "圖例",
    legTw: "台灣放假（週末、國定假日）",
    legLeave: "要請的假",
    legWork: "上班日",
    legPeak: "日本人潮期（黃金週、お盆、年末年始、銀色週）",
    legLong: "日本一般三連休",
    pickDay: "點日曆上的日期，看那天台灣、日本各是什麼日子。",
    tw: "台灣",
    jp: "日本",
    twOff: "放假",
    twWork: "上班",
    twLeave: "要請假",
    twUnknown: "辦公日曆尚未公告，只看週末",
    jpNormal: "一般日子",
    jpWeekend: "週末",
    jpHits: "這段時間日本",
    jpNone: "沒有跟日本的連休或人潮期重疊。",
    overlap: (d: number) => `重疊 ${d} 天`,
    detail: "這個方案",
    yearView: "全年一覽",
    yearViewAlt: (y: number, n: number) => `${y} 年全年月曆圖：每天一格，標出台灣放假、目前列出的 ${n} 個方案要請的假，以及日本的連假人潮期。細節看上面的方案清單。`,
    holidayList: "台灣放假日清單（官方公告）",
    holidayListNote: "只列有名稱的放假日；週六日預設放假。",
    colDate: "日期",
    colName: "名稱",
    off: "請假",
  },
  en: {
    year: "Year",
    yearOpt: (y: number) => (y === 2026 ? "2026 (rest of year)" : String(y)),
    leave: "Leave days I can take",
    leaveOpt: (n: number) => (n === 0 ? "None" : `${n} day${n > 1 ? "s" : ""}`),
    sortDays: "Days off",
    sortDate: "Date",
    sortCrowd: "Japan crowds",
    daysAsc: "Short → long",
    daysDesc: "Long → short",
    dateAsc: "Early → late",
    dateDesc: "Late → early",
    crowdAsc: "Quiet → busy",
    crowdDesc: "Busy → quiet",
    daysUnit: (n: number) => `${n} days`,
    leaveUnit: (n: number) => (n === 0 ? "No leave needed" : `${n} leave day${n > 1 ? "s" : ""}`),
    gain: (g: number) => `${g} bonus days`,
    spare: (n: number) => `${n} leave day${n > 1 ? "s" : ""} left over: add ${n > 1 ? "them" : "it"} before or after to stretch the trip.`,
    open: "Taiwan has not yet published the 2028 office calendar (due by 30 June 2027), so the last days here only count weekends.",
    none: "No plan uses that many leave days. Try another year or a different number.",
    freeTitle: "Long weekends with no leave",
    freeNote: "These need no leave and cost none of your days, so they are listed separately. The plans above use the leave days you picked.",
    legend: "Legend",
    legTw: "Taiwan day off (weekend, public holiday)",
    legLeave: "Leave day you take",
    legWork: "Workday",
    legPeak: "Japan holiday rush (Golden Week, Obon, New Year, Silver Week)",
    legLong: "Japan regular long weekend",
    pickDay: "Tap a date to see what it is in Taiwan and in Japan.",
    tw: "Taiwan",
    jp: "Japan",
    twOff: "day off",
    twWork: "workday",
    twLeave: "leave day",
    twUnknown: "calendar not published yet, weekends only",
    jpNormal: "ordinary day",
    jpWeekend: "weekend",
    jpHits: "In Japan during this time",
    jpNone: "No overlap with a Japanese long weekend or holiday rush.",
    overlap: (d: number) => `${d} day${d > 1 ? "s" : ""} overlap`,
    detail: "This plan",
    yearView: "Whole year",
    yearViewAlt: (y: number, n: number) => `Calendar of ${y}, one cell per day, showing Taiwan days off, the leave days of the ${n} plans listed, and Japan's holiday crowd periods. Details are in the plan list above.`,
    holidayList: "Taiwan public holidays (official notice)",
    holidayListNote: "Only named holidays are listed; Saturdays and Sundays are days off by default.",
    colDate: "Date",
    colName: "Name",
    off: "Leave",
  },
} as const;

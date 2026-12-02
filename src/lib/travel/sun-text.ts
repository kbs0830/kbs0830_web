import { fmtClock, hoursMinutes, MID_MONTH_DAY, sunTimes, type SunTimes } from "@/lib/travel/sun";
import { MONTH_EN } from "@/lib/travel/city-guide-en";
import { jpCity, type JpCityId } from "@/lib/travel/weather-cities";
import type { Locale } from "@/lib/i18n/config";

// 天氣頁的日出日落文字（2026-12-02）：數字由 lib/travel/sun.ts 算（跟國立天文台比對，誤差 1 分鐘內），這裡把數字變成三種語言的句子。
// 「下午 4 點天就黑」「白天比高雄短 1 小時」這類說法全是從數字推出來的，不是手寫的。
// 高雄座標只用來比白天長度（台灣是 UTC+8，白天長度跟時區無關）。

const KAOHSIUNG = { lat: 22.63, lon: 120.3 };
/** 月中代表日用的年份（跟年份關係很小：同一天每年差不到 1 分鐘） */
export const SUN_YEAR = 2026;

export interface SunDay {
  sunrise: string; // "06:52"
  sunset: string;
  daylight: { h: number; m: number };
  /** 這天的白天比高雄（同一天）長還是短，分鐘；正的＝比高雄長 */
  vsKaohsiung: number;
  raw: SunTimes;
}

export function sunDay(id: JpCityId, year: number, month: number, day: number): SunDay {
  const c = jpCity(id);
  const t = sunTimes(c.lat, c.lon, year, month, day, 9);
  const kh = sunTimes(KAOHSIUNG.lat, KAOHSIUNG.lon, year, month, day, 8);
  return { sunrise: fmtClock(t.sunrise!), sunset: fmtClock(t.sunset!), daylight: hoursMinutes(t.daylight), vsKaohsiung: Math.round(t.daylight - kh.daylight), raw: t };
}

/** 月中（15 日）的日出日落 */
export const sunMid = (id: JpCityId, month: number) => sunDay(id, SUN_YEAR, month, MID_MONTH_DAY);

const hhmm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};

/** "16:03" → 中日文維持 24 小時制、英文用 "4:03 pm"（英文使用者看 12 小時制比較順） */
export function clockText(hhmmStr: string, locale: Locale): string {
  if (locale !== "en") return hhmmStr;
  const [h, m] = hhmmStr.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** 「X 小時 Y 分」 */
export function daylightText(d: { h: number; m: number }, locale: Locale): string {
  if (locale === "ja") return `${d.h}時間${d.m}分`;
  if (locale === "en") return `${d.h}h ${d.m}m`;
  return `${d.h} 小時 ${d.m} 分`;
}

/** 日落的實用說法：從日出、日落時刻推出來。沒有特別的就回 null（不硬寫） */
export function sunNote(id: JpCityId, month: number, locale: Locale): string | null {
  const s = sunMid(id, month);
  const set = hhmm(s.sunset);
  const rise = hhmm(s.sunrise);
  const city = locale === "ja" ? jpCity(id).ja : locale === "en" ? jpCity(id).en : jpCity(id).zh;
  const parts: string[] = [];
  const lessThanKh = s.vsKaohsiung <= -45;
  const moreThanKh = s.vsKaohsiung >= 45;
  const gap = hoursMinutes(Math.abs(s.vsKaohsiung));
  const gapText = locale === "ja" ? `${gap.h}時間${gap.m}分` : locale === "en" ? `${gap.h} h ${gap.m} min` : `${gap.h} 小時 ${gap.m} 分`;
  // 日落時刻（24 小時制 → 「下午 X 點」）
  const pm = Math.floor(set / 60) - 12;
  if (set < 17 * 60) {
    if (locale === "zh-Hant") parts.push(`日落約 ${s.sunset}，下午 ${pm} 點多天就開始暗了，戶外景點最好排在下午 3 點前`);
    else if (locale === "ja") parts.push(`日の入りは ${s.sunset} ごろ。午後${pm}時台には暗くなり始めるので、屋外の観光は午後3時前までに`);
    else parts.push(`the sun sets at about ${clockText(s.sunset, locale)}, so it is getting dark by ${pm} pm; plan outdoor sights before about 3 pm`);
  } else if (set >= 19 * 60) {
    if (locale === "zh-Hant") parts.push(`日落約 ${s.sunset}，天黑得晚，傍晚還有很長的時間可以逛`);
    else if (locale === "ja") parts.push(`日の入りは ${s.sunset} ごろ。夜まで明るく、夕方も長く観光できます`);
    else parts.push(`the sun sets at about ${clockText(s.sunset, locale)}, so evenings stay light for a long time`);
  }
  if (rise <= 4 * 60 + 30) {
    if (locale === "zh-Hant") parts.push(`日出約 ${s.sunrise}，天亮得很早`);
    else if (locale === "ja") parts.push(`日の出は ${s.sunrise} ごろと早く、朝から明るくなります`);
    else parts.push(`the sun rises as early as ${clockText(s.sunrise, locale)}`);
  }
  if (lessThanKh) {
    if (locale === "zh-Hant") parts.push(`白天比高雄短約 ${gapText}`);
    else if (locale === "ja") parts.push(`昼の長さは高雄（台湾）より約${gapText}短くなります`);
    else parts.push(`daylight is about ${gapText} shorter than in Kaohsiung`);
  } else if (moreThanKh) {
    if (locale === "zh-Hant") parts.push(`白天比高雄長約 ${gapText}`);
    else if (locale === "ja") parts.push(`昼の長さは高雄（台湾）より約${gapText}長くなります`);
    else parts.push(`daylight is about ${gapText} longer than in Kaohsiung`);
  }
  if (parts.length === 0) return null;
  const head = locale === "ja" ? `${jpCity(id).ja}の${month}月中旬：` : locale === "en" ? `${city} in mid-${MONTH_EN[month - 1]}: ` : `${city} ${month} 月中旬：`;
  // 英文句首小寫會很怪：句號後第一個字母大寫

  const joined = parts.join(locale === "en" ? "; " : locale === "ja" ? "。" : "；");
  const body = locale === "en" ? joined.charAt(0).toUpperCase() + joined.slice(1) : joined;
  return `${head}${body}${locale === "en" ? "." : "。"}`;
}

/** 計算方式說明（天氣頁、月別頁的 ToolNote 共用）：公式、比對對象、誤差、時區、沒算進去的東西 */
export function sunMethodText(locale: Locale): string {
  if (locale === "ja") {
    return "日の出・日の入り・昼の長さは、天文計算（NOAA の太陽位置アルゴリズム。太陽の赤緯と均時差から、太陽の上端が地平線に重なる時刻を出します）でこのサイト内で計算しています。国立天文台の暦計算室が公表している2026年の各都市の日の出入りと全365日で比べ、差は1分以内でした。時刻は日本標準時（台湾より1時間早い）で、月別ページは月の15日の値です。標高や山・ビルによる遮りは含みません。";
  }
  if (locale === "en") {
    return "Sunrise, sunset and day length are calculated on this site from the NOAA solar-position algorithm (the sun's declination and the equation of time give the moment the top edge of the sun meets the horizon, with 34′ of atmospheric refraction). Checked against the National Astronomical Observatory of Japan's published 2026 sunrise and sunset times for all 365 days in these nine cities, the difference was within 1 minute. Times are Japan Standard Time (1 hour ahead of Taiwan), and the monthly pages use the 15th of the month. Elevation and obstruction by mountains or buildings are not included.";
  }
  return "日出、日落與白天長度是這個網站用天文公式自己算的（NOAA 的太陽位置演算法：由太陽赤緯與時差算出太陽上緣碰到地平線的時刻，已含大氣折射 34′）。跟國立天文台（NAOJ）暦計算室公布的 2026 年各城市日出日落、全年 365 天逐日比對，誤差在 1 分鐘內。時間是日本標準時間（比台灣快 1 小時），每月頁用該月 15 日的數字；沒有算進海拔，也不含山或高樓的遮擋。";
}

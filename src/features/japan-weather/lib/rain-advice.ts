// 預報有雨時的「帶傘」提醒（2026-12-13）。純函式、沒有 import 任何伺服器模組，單元測試直接跑。
// 資料來源是 weather.ts 的 DayForecast：全天最高降雨機率 rain（Open-Meteo precipitation_probability_max，%）與天氣文字 label。

/**
 * 降雨機率 ≥ 這個值就提醒帶傘（含剛好等於）。
 * 取 50%：Open-Meteo 的機率是「那個小時有 ≥0.1 mm 降水」的機率，全天取最大值，本來就偏高；
 * 再低（30%）晴天也常出現提醒，提醒多了就沒人看。
 */
export const UMBRELLA_RAIN_PCT = 50;

/** 天氣文字是雨或雷雨就提醒，不管機率欄有沒有值（機率欄缺值時的後備；雪不算，要帶傘也不是傘能解決的） */
const WET_LABELS = new Set(["雨", "雷雨"]);

export type RainInput = { rain: number | null; label: string };

export function needsUmbrella(d: RainInput): boolean {
  return (d.rain != null && d.rain >= UMBRELLA_RAIN_PCT) || WET_LABELS.has(d.label);
}

/** 「要帶傘（降雨機率 70%）」；沒有機率值時只寫「要帶傘」。不需要帶傘回 null */
export function umbrellaText(d: RainInput, locale: "zh-Hant" | "ja" | "en"): string | null {
  if (!needsUmbrella(d)) return null;
  const p = d.rain;
  if (locale === "en") return p == null ? "Bring an umbrella" : `Bring an umbrella (${p}% chance of rain)`;
  if (locale === "ja") return p == null ? "傘を持っていきましょう" : `傘を持っていきましょう（降水確率 ${p}%）`;
  return p == null ? "要帶傘" : `要帶傘（降雨機率 ${p}%）`;
}

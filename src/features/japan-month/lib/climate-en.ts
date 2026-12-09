import { clothingAdvice } from "@/features/japan-weather/lib/weather";
import { CLOTHING_EN, MONTH_EN, OUTFIT_EN, weatherEn } from "@/features/japan-weather/lib/city-guide-en";
import { cityMonthInfo, rainSeasonsFor, type CityMonthInfo } from "@/features/japan-weather/lib/fukuoka-climate";
import { jpCity, type JpCityId } from "@/shared/registry/weather-cities";

// 英文版的天氣・穿著（2026-12-02，天氣頁英文版）：做法跟 climate-ja.ts 一樣——數字、區間、判定都用中文版那一份（fukuoka-climate.ts、features/japan-weather/lib/weather.ts），
// 這裡只放英文文字。標題照英文搜尋的寫法：「Sapporo weather in December: average temps & what to wear」。
// 英文頁不能有漢字（e2e/i18n.spec.ts），所以地名用 weather-cities.ts 的 en，測站名用 stationEn。

export { weatherEn };
export const clothingAdviceEn = (temp: number) => {
  const zh = clothingAdvice(temp);
  return CLOTHING_EN[zh] ?? zh;
};

/** 攝氏→華氏（英文使用者習慣看華氏，標題與第一句同時寫兩個） */
export const toF = (c: number) => Math.round((c * 9) / 5 + 32);
export const cf = (c: number) => `${c}°C (${toF(c)}°F)`;

function rainNoteEn(month: number, rainyDays: number, id: JpCityId, snowDays = 0): string | null {
  const { plum, typhoon } = rainSeasonsFor(id);
  const notes: string[] = [];
  if (plum?.months.includes(month)) notes.push(plum.en);
  if (typhoon?.months.includes(month)) notes.push(typhoon.en);
  if (snowDays >= 3) notes.push(`The JMA normals show about ${snowDays} snow days this month${snowDays >= 10 ? ", with snowy or icy pavements common, so wear shoes with good grip" : ""}`);
  if (rainyDays >= 15) notes.push(`It rains on an average of ${rainyDays} days this month (1 mm or more), so bring a folding umbrella or a light rain jacket`);
  else if (rainyDays >= 11) notes.push(`It rains on about ${rainyDays} days this month, so a folding umbrella in your bag is a good idea`);
  return notes.length ? `${notes.join(". ")}.` : null;
}

export interface CityMonthInfoEn extends Omit<CityMonthInfo, "outfit"> {
  outfit: { tier: string; summary: string; items: string[] };
}

/** 月別頁（英文）。數字跟中文版同一個 cityMonthInfo() */
export function cityMonthInfoEn(id: JpCityId, month: number): CityMonthInfoEn | null {
  const zh = cityMonthInfo(id, month);
  if (!zh) return null;
  const outfit = OUTFIT_EN[zh.outfit.tier];
  if (!outfit) throw new Error(`No English text for outfit tier "${zh.outfit.tier}"`);
  const { city: c, kaohsiung: k } = zh;
  const name = jpCity(id).en;
  const m = MONTH_EN[month - 1];
  // 跟中文版同一個條件：白天差距不到 2 度就不寫「比高雄冷」
  const highGap = Math.round((k.high - c.high) * 10) / 10;
  const lowGap = Math.round((k.low - c.low) * 10) / 10;
  const vs = highGap >= 2 ? `That is about ${Math.round(highGap)}°C colder than Kaohsiung by day and ${Math.round(Math.max(lowGap, 0))}°C colder in the morning and evening.` : "Temperatures are similar to Kaohsiung's, so there is no need to change your wardrobe.";
  const answer = `${name} in ${m} averages a low of ${cf(c.low)} and a high of ${cf(c.high)}. Suggested outfit: "${outfit.tier}". ${outfit.summary} ${vs}`;
  const jma = jpCity(id).data === "jma";
  return {
    ...zh,
    outfit,
    rainNote: rainNoteEn(month, c.rainyDays, id, c.snowDays),
    title: `${name} weather in ${m}: temperature & what to wear`,
    description: `${name} weather in ${m}: average low ${cf(c.low)}, high ${cf(c.high)}. What to wear: "${outfit.tier}". ${vs} ${jma ? "Japan Meteorological Agency 1991–2020 normals, not a forecast." : "Average of the last 10 years, not a forecast."}`,
    answer,
  };
}

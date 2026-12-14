import "server-only";
import { weeklyFlights } from "@/features/airport-distance/lib/air-schedule";
import { highlightsFor } from "@/features/japan-weather/lib/city-guide";
import { cityMonthData, MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { CITY_AIRPORTS, TW_ORIGINS, type CompareCity, type TwOrigin } from "@/features/japan-compare/lib/compare";

// 把 13 個日本城市的月氣候、這個月的特色、台灣各機場的表定每週班次組成畫面要的資料（伺服器端，頁面當 props 傳給 client 元件）。
// 全部是已經在站上的資料（climate-data.json、jma-normals.json、public/air-schedule/tw-jp.json），不打任何外部 API。
export function buildCompareCities(): CompareCity[] {
  return JP_WEATHER_CITIES.map((c) => {
    const data = cityMonthData(c.id);
    const flights = Object.fromEntries(TW_ORIGINS.map((o) => [o.code, CITY_AIRPORTS[c.id].reduce((n, jp) => n + weeklyFlights(`${o.code}-${jp}`), 0)])) as Record<TwOrigin, number>;
    return {
      id: c.id,
      zh: c.zh,
      data: c.data,
      airports: [...CITY_AIRPORTS[c.id]],
      months: MONTHS.map((m) => {
        const d = data[m - 1];
        return { high: d.high, low: d.low, rainyDays: d.rainyDays, ...(d.snowDays != null ? { snowDays: d.snowDays } : {}), highlights: highlightsFor(c.id, m).map((h) => h.zh) };
      }),
      flights,
    };
  });
}

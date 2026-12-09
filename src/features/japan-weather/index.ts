// japan-weather 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/japan-weather/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { ForecastTable } from "./components/CityWeatherPage"; // ← taiwan-weather
export { default as AnswerLayout } from "./components/route-weather/AnswerLayout"; // ← airport-distance
export { AsideLinks, AsideSummary } from "./components/route-weather/cards"; // ← airport-distance
export { default as RouteCards } from "./components/route-weather/RouteCards"; // ← airport-distance
export { default as SunStrip } from "./components/SunStrip"; // ← sapporo-snow-festival
export { airportLinks, cityFaq, COMFORT, highlightsFor, jmaNormalsUrl } from "./lib/city-guide"; // ← japan-month、my-trip、sakura、sapporo-snow-festival、tool-catalog
export { CLOTHING_EN, highlightsEn, MONTH_EN, MONTH_SHORT_EN, OUTFIT_EN, weatherEn } from "./lib/city-guide-en"; // ← japan-month、sapporo-snow-festival、ski-weather
export { clothingAdviceJa, OUTFIT_JA, weatherJa } from "./lib/climate-ja"; // ← taiwan-weather
export { JAPAN_WEATHER_FAQ } from "./lib/faq"; // ← tool-catalog
export { FUKUOKA_WEATHER_FAQ } from "./lib/faq-fukuoka"; // ← tool-catalog
export { OSAKA_WEATHER_FAQ } from "./lib/faq-osaka"; // ← tool-catalog
export { TOKYO_WEATHER_FAQ } from "./lib/faq-tokyo"; // ← tool-catalog
export { cityMonthData, cityMonthInfo, MONTHS, outfitFor, rainSeasonsFor, type CityMonthInfo } from "./lib/fukuoka-climate"; // ← japan-month、my-trip、sapporo-snow-festival、taiwan-weather、tool-catalog
export { outfitFor as outfit_outfitFor } from "./lib/outfit"; // ← my-trip
export { minutesText, scheduledMinutes } from "./lib/route-weather-links"; // ← airport-distance
export { sunMid } from "./lib/sun-text"; // ← sapporo-snow-festival
export { clothingAdvice, getJapanForecast, getTaiwanForecast, getWeather } from "./lib/weather"; // ← japan-month、my-trip、taiwan-weather

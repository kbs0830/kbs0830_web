// airport-distance 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/airport-distance/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { AIR_SCHEDULE_UPDATED } from "./lib/air-schedule"; // ← direct-flights-japan
export { AIRPORT_DISTANCE_FAQ } from "./lib/faq"; // ← tool-catalog
export { airlineOf } from "./lib/route-flights"; // ← khh-punctuality
export { greatCircleKm, hm } from "./lib/flight-calc"; // ← flight-poster、japan-weather
export { flightHours, kmToMiles } from "./lib/flight-calc"; // ← developers（MCP）
export { airportByCode } from "./lib/airport-table"; // ← developers（MCP）
export { allRouteSlugs, DESTINATIONS, destinationsOf, ORIGINS, routeInfo, routeSlug, type RouteAirport, type RouteInfo } from "./lib/popular-routes"; // ← direct-flights-japan、japan-month、japan-weather、ski-weather、taiwan-weather、tool-catalog
export { AIRPORT_JA, routeJa } from "./lib/popular-routes-ja"; // ← japan-weather、taiwan-weather
export { AIR_SCHEDULE_WINDOW_TO, weeklyFlights } from "./lib/air-schedule"; // ← japan-compare

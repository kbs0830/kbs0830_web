// airports 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/airports/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { getBoards, taiwanFuk, type Flight } from "./lib/airport-board"; // ← taiwan-fukuoka、typhoon-flights
export { delaysUpdatedAt, readDelays } from "./lib/airport-delay-recorder"; // ← airport-distance、radar、stats
export { delayMinutes, summarizeDelaysRange, type DelayStore, type DelaySummary } from "./lib/airport-delays"; // ← airport-distance、khh-punctuality、stats
export { PLACE_EN } from "./lib/airport-en"; // ← radar
export { STATUS_EN, TW_AIRPORT_EN } from "./lib/board-en"; // ← taiwan-fukuoka
export { STATUS_JA, TW_AIRPORT_JA } from "./lib/board-ja"; // ← taiwan-fukuoka
export { khhFaq } from "./lib/khh-faq"; // ← tool-catalog
export { default as TimeLegend } from "./components/TimeLegend"; // ← taiwan-fukuoka

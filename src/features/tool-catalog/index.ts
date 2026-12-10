// tool-catalog 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/tool-catalog/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { default as DatasetJsonLd } from "./components/DatasetJsonLd"; // ← air-travel-stats、intercity-bus、kaohsiung-accidents、tra、water-hardness
export { default as ToolFaq } from "./components/ToolFaq"; // ← ai-crawlers、air-travel-stats、airport-distance、airport-to-city、airports、area、csp、direct-flights-japan、flight-poster、freeway、intercity-bus、japan-earthquake、japan-weather、kaohsiung-accidents、kaohsiung-transit-live、mrt、my-trip、rent-cost、ski-weather、taiwan-fukuoka、taiwan-weather、thsr、timestamp、tra、vram、water-hardness
export { toolCardCount } from "./lib/tool-cards"; // ← home
export { TOOL_FAQ, toolFaq } from "./lib/tool-faq"; // ← seo
export { readToolViews, toolsToday } from "./lib/tool-views"; // ← home
export { MANUAL_ORDER, rankOverview, TOOL_LINES } from "./lib/tools-overview"; // ← fun、home

// jpy 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/jpy/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { cheaperThanPct, cheapestCashBank } from "./components/JpyHeadline"; // ← my-trip
export { default as JpyRateLive } from "./components/JpyRateLive"; // ← projects
export { JPY_FAQ } from "./lib/faq"; // ← tool-catalog
export { getJpyBankRates, getJpyRate, type JpyRate } from "./lib/jpy-rate"; // ← japan-tax、japan-weather、my-trip、taiwan-customs、thsr
export { isJpyRate } from "./lib/jpy-rate-guard"; // ← japan-tax、taiwan-customs、thsr
export { bestCashSell } from "./lib/yen-card"; // ← japan-tax

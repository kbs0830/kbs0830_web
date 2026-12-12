// jr-pass 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/jr-pass/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { JR_PASS_FAQ } from "./lib/faq"; // ← tool-catalog
export { compare, MAX_DAYS, PRESETS, verdict, type Picks } from "./lib/calc"; // ← developers（MCP）
export { PASS_CHECKED, PASS_SRC } from "./lib/passes"; // ← developers（MCP）
export { AREA_LABEL, FARE_CHECKED, SEGMENTS } from "./lib/segments"; // ← developers（MCP）

// mrt 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/mrt/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { default as LineChip } from "./components/LineChip"; // ← kaohsiung-transit-live
export { ALL_STATIONS, lineOf, parseCode, type KrtcStation, type SystemId } from "./lib/data"; // ← kaohsiung-transit-live
export { MRT_FAQ } from "./lib/faq"; // ← tool-catalog

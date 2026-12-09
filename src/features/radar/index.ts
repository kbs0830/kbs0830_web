// radar 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/radar/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { default as RadarCardChart } from "./components/RadarCardChart"; // ← home
export { default as RadarSnapshot } from "./components/RadarSnapshot"; // ← projects
export { default as RadarStatus, RadarBadge } from "./components/RadarStatus"; // ← home、travel
export { apiRadar, radarTotal } from "./lib/radar-api"; // ← developers、home
export { listPublicHistory, listPublicRadarCsv, publicDailyHistoryFile, publicHistoryDaily, RADAR_CSV_KEEP_DAYS } from "./lib/radar-csv"; // ← radar-data

// election-map 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/election-map/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

import "./components/election.css"; // ← water-hardness
export { default as ElectionMap } from "./components/ElectionMap"; // ← water-hardness
export { ELECTION_MAP_FAQ } from "./lib/faq"; // ← tool-catalog
export { loadCountyGeo, loadTownGeo } from "./lib/loader"; // ← water-hardness
export { countyLabel, NO_LABEL } from "./lib/model"; // ← water-hardness
export { NO_DATA_FILL } from "./lib/palette"; // ← water-hardness
export { type CountyGeo, type TownGeo, type ViewBox } from "./lib/types"; // ← water-hardness

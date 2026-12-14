// ops 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/ops/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { groupByMonth, readChangelog, type ChangelogEntry } from "./lib/changelog"; // ← now、seo、stats
export { readSiteFacts } from "./lib/colophon"; // ← admin、home
export { localizedNodes } from "./lib/colophon-nodes"; // ← home
export { default as ColophonDiagram, type DiagramNode } from "./components/ColophonDiagram"; // ← home
export { readCspCounts, trustedTypesSummary } from "./lib/csp-reports"; // ← admin
export { incidents } from "./lib/incidents"; // ← stats
export { incidentsEn } from "./lib/incidents-en"; // ← stats
export { readLiveKeyTile } from "./lib/live-key"; // ← admin
export { readServerErrors } from "./lib/server-errors"; // ← admin
export { availability, DEPLOY_STEPS, readDeploys, readLastDeployRun, readRestarts, readUptime, recentDeployAverage, type Deploy, type DeployResult, type RestartEvent } from "./lib/status"; // ← admin、home、now、stats

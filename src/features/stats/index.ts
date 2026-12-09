// stats 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/stats/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { readCloudflareSummary } from "./lib/cloudflare-analytics"; // ← ops
export { readFeedbackSummary, REASON_LABEL, type FeedbackSummary } from "./lib/feedback"; // ← admin
export { isNotMe, setNotMe } from "./lib/not-me"; // ← admin、home
export { presenceCount } from "./lib/presence"; // ← admin
export { buildReport, delta, PERIOD_NAMES, resolveRange, type Entry, type Period, type Report, type ReportRange } from "./lib/reports"; // ← admin
export { readSearchConsole, type GscCache } from "./lib/search-console"; // ← admin
export { readSearchIndex, type SearchIndex } from "./lib/search-index"; // ← admin
export { readCountryCounts } from "./lib/site-stats"; // ← ops
export { type UsageSummary } from "./lib/usage-events"; // ← admin
export { BROWSER_LABEL, DWELL_LABELS, SCROLL_STEPS } from "./lib/usage-shared"; // ← admin
export { classifyUA, readDetail, taipeiTime, type DayDetail } from "./lib/visit-detail"; // ← admin、tool-catalog
export { readYoutube, readYoutubeReferrals, viewDeltas } from "./lib/youtube"; // ← admin

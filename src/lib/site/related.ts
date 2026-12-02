import type { Route } from "next";

// 文章 ↔ 工具互相連結（TODO V8，2026-11-27）：文章解釋「為什麼」、工具直接幫你修，兩邊其實是同一件事。
// 互相連結對 Google 判斷主題、對訪客都有幫助。文章頁最後列「相關工具」、工具頁最後列「相關記事」（RelatedLinks.tsx）。
// 只列真的有關的；新增文章或工具時在這裡加一行。key 是文章 slug，value 是工具網址（要在 lib/site/site-map.ts 的 TOOL_PAGES 裡）。
export const POST_TOOLS: Record<string, Route[]> = {
  "tailwind-v4-bracket-var": ["/tools/tailwind-v4-vars"],
  "task-scheduler-72-hours": ["/tools/ps1-encoding", "/tools/task-xml"],
  "visitor-stats-bot-pollution": ["/tools/ai-crawlers"],
  "ci-polluted-stats": ["/tools/ai-crawlers"],
  "tunnel-down-four-days": ["/tools/power-cost", "/tools/tunnel-config"],
  "vscode-locks-next": ["/tools/power-cost"],
  // 2026-12-02 補齊旅行／日本類（首頁、文章導流到熱門工具）：文章寫「怎麼做出來的」，讀完最自然的下一步是直接用
  "japan-travel-tools-refund-voltage-card": ["/tools/tax-free", "/tools/plug-check", "/tools/yen-card", "/tools/jpy"],
  "generated-seo-pages-honest-numbers": ["/tools/airport-distance", "/tools/fukuoka-weather", "/tools/airport-to-city"],
  "gov-open-data-air-travel-stats": ["/tools/air-travel-stats", "/tools/taiwan-fukuoka"],
  "great-circle-flight-poster-antimeridian": ["/tools/flight-poster", "/tools/airport-distance"],
  "holidays-squawk-contrast-tools": ["/tools/jp-holidays", "/tools/squawk", "/tools/contrast"],
  "tools-search-and-timezone-no-library": ["/tools/airport-distance", "/tools/timestamp"],
  "cron-jwt-tunnel-config-tools": ["/tools/cron", "/tools/encode", "/tools/tunnel-config"],
  "kaohsiung-traffic-accidents-bad-coordinates": ["/tools/kaohsiung-accidents"],
  "radar-live-phone-viewers": ["/airports/khh", "/tools/squawk"],
  "radar-live-stream-delayed-positions": ["/tools/squawk", "/tools/metar"],
  "diy-adsb-receiver-raspberry-pi-rtl-sdr": ["/tools/squawk", "/airports/khh"],
  "axe-opacity-contrast": ["/tools/contrast"],
  "lighthouse-wcag-contrast": ["/tools/contrast"],
  "election-map-config-driven": ["/tools/election-map"],
  "election-map-modular-2028": ["/tools/election-map"],
  "election-map-open-data-pitfalls": ["/tools/election-map"],
  "election-map-population-structure": ["/tools/election-map"],
  "election-map-static-to-react": ["/tools/election-map"],
  "csp-cloudflare-injected": ["/tools/csp"],
};

export const toolsForPost = (slug: string): Route[] => POST_TOOLS[slug] ?? [];

export const postsForTool = (href: string): string[] =>
  Object.entries(POST_TOOLS)
    .filter(([, tools]) => tools.includes(href as Route))
    .map(([slug]) => slug);

import type { Route } from "next";

// 文章 ↔ 工具互相連結（TODO V8，2026-11-27）：文章解釋「為什麼」、工具直接幫你修，兩邊其實是同一件事。
// 互相連結對 Google 判斷主題、對訪客都有幫助。文章頁最後列「相關工具」、工具頁最後列「相關記事」（RelatedLinks.tsx）。
// 只列真的有關的；新增文章或工具時在這裡加一行。key 是文章 slug，value 是工具網址（要在 shared/registry/site-map.ts 的 TOOL_PAGES 裡）。
export const POST_TOOLS: Record<string, Route[]> = {
  "tailwind-v4-bracket-var": ["/tools/csp"],
  "task-scheduler-72-hours": ["/tools/csp"],
  "visitor-stats-bot-pollution": ["/tools/ai-crawlers"],
  "ci-polluted-stats": ["/tools/ai-crawlers"],
  "tunnel-down-four-days": ["/tools/vram", "/tools/csp"],
  "vscode-locks-next": ["/tools/vram"],
  // 2026-12-02 補齊旅行／日本類（首頁、文章導流到熱門工具）：文章寫「怎麼做出來的」，讀完最自然的下一步是直接用
  "japan-travel-tools-refund-voltage-card": ["/tools/japan-tax", "/tools/plug-check", "/tools/jpy"],
  "generated-seo-pages-honest-numbers": ["/tools/airport-distance", "/tools/fukuoka-weather", "/tools/airport-to-city"],
  "gov-open-data-air-travel-stats": ["/tools/air-travel-stats", "/tools/taiwan-fukuoka"],
  "great-circle-flight-poster-antimeridian": ["/tools/flight-poster", "/tools/airport-distance"],
  "holidays-squawk-contrast-tools": ["/tools/jp-holidays", "/tools/metar"],
  "tools-search-and-timezone-no-library": ["/tools/airport-distance", "/tools/timestamp"],
  "cron-jwt-tunnel-config-tools": ["/tools/timestamp", "/tools/csp"],
  "kaohsiung-traffic-accidents-bad-coordinates": ["/tools/kaohsiung-accidents"],
  "radar-live-phone-viewers": ["/airports/khh", "/tools/metar"],
  "radar-live-stream-delayed-positions": ["/tools/metar"],
  "diy-adsb-receiver-raspberry-pi-rtl-sdr": ["/tools/metar", "/airports/khh"],
  "election-map-config-driven": ["/tools/election-map"],
  "election-map-modular-2028": ["/tools/election-map"],
  "election-map-open-data-pitfalls": ["/tools/election-map"],
  "election-map-population-structure": ["/tools/election-map"],
  "election-map-static-to-react": ["/tools/election-map"],
  "csp-cloudflare-injected": ["/tools/csp"],
  // 2026-12-13 補齊文章↔工具（麻糬 L-03／S-18）：只配強相關；每篇文章最多 2 個工具、每個新配的工具頁最多 2 篇文章
  "flight-number-lookup-no-new-api": ["/tools/flight-number"],
  "fukuoka-garbage-tool": ["/tools/fukuoka-garbage"],
  "fukuoka-transit-pass-worth-it": ["/tools/fukuoka-transit-pass"],
  "taiwan-airports-direct-flights-japan-cities": ["/tools/airport-to-city"],
  "taiwan-to-fukuoka-flights-by-airport-winter-2026": ["/tools/taiwan-fukuoka", "/tools/fukuoka-weather"],
  "jr-pass-after-price-hike-who-still-wins": ["/tools/jr-pass", "/tools/japan-intercity"],
  "fukuoka-35sqm-condo-costs-taiwanese-buyer": ["/tools/japan-home-cost"],
  "japan-living-cost-official-rates": ["/tools/japan-living-cost"],
  "japan-voltage-100v-taiwan-appliances": ["/tools/plug-check"],
  "intercity-bus-half-routes-have-fares": ["/tools/intercity-bus"],
  "leave-planner-taiwan-holidays-japan-crowds": ["/tools/leave-planner"],
  "luggage-rules-official-sources-surprises": ["/tools/luggage-rules", "/tools/power-bank"],
  "my-trip-one-page-japan-planner": ["/tools/my-trip"],
  "tw-jp-parcel-shipping-compare": ["/tools/tw-jp-parcel"],
  "sakura-koyo-north-south": ["/tools/sakura", "/tools/koyo"],
  "taiwan-customs-official-vs-blog-posts": ["/tools/taiwan-customs", "/tools/japan-tax"],
  "mrt-platforms-official-source-no-internal-api": ["/tools/mrt"],
  "tra-train-numbers-bopomofo-codes": ["/tools/tra"],
  "thsr-crossing-timetable-pdf-chainage": ["/tools/thsr"],
  "taiwan-water-hardness-map": ["/tools/water-hardness"],
  // 2026-12-13 再檢查一輪：文章本身就是在講該工具的資料或做法
  "taiwan-japan-flight-time-both-directions": ["/tools/airport-distance"],
  "khh-punctuality": ["/tools/khh-punctuality"],
  "leave-planner-missed-adjacent-leave": ["/tools/leave-planner"],
  "squawk-7500-7600-7700-meaning": ["/tools/metar"],
  "tra-crossing-mileage-single-track": ["/tools/tra"],
  "water-hardness-county-average-min-max": ["/tools/water-hardness"],
  "rtx-3070-local-llm-benchmark": ["/tools/vram"],
};

export const toolsForPost = (slug: string): Route[] => POST_TOOLS[slug] ?? [];

export const postsForTool = (href: string): string[] =>
  Object.entries(POST_TOOLS)
    .filter(([, tools]) => tools.includes(href as Route))
    .map(([slug]) => slug);

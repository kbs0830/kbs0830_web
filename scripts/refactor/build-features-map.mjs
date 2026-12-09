// 產生 scripts/refactor/features-map.json（舊路徑 → 新路徑）——2026-12-09 以功能為單位的模組結構（docs/architecture.md）。
// 規則照順序比對：先「明確規則」（整個資料夾或單檔），剩下的照「哪些路由用到它」自動歸屬（只有一個功能用到 → 那個功能）。
// 兩個以上功能都用到、規則又沒寫的，會列在輸出最後要人決定（加進 FILE_RULES）。
//
// 跑：node scripts/refactor/build-features-map.mjs        （寫 features-map.json，列出沒歸屬的檔）
//     node scripts/refactor/build-features-map.mjs --check （只檢查，不寫檔；有沒歸屬的 exit 1）
//
// 只在搬家那一次用；搬完之後 src/lib、src/components 不存在，再跑會說「沒有要搬的檔」。
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(import.meta.dirname, "features-map.json");
const p = (...a) => path.posix.join(...a);

function walk(dir, list = []) {
  if (!fs.existsSync(path.join(ROOT, dir))) return list;
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = p(dir, e.name);
    if (e.isDirectory()) walk(rel, list);
    else list.push(rel);
  }
  return list;
}

// ── 1. 工具路由 slug → 功能 ─────────────────────────────────────────────
const JP_WEATHER = ["fukuoka", "osaka", "tokyo", "sapporo", "okinawa", "kyoto", "nagoya", "hiroshima", "sendai", "kumamoto", "kagoshima", "hakodate", "kanazawa"];
const TW_WEATHER = ["taipei", "taichung", "kaohsiung"];
const ROUTE_FEATURE = {
  ...Object.fromEntries(JP_WEATHER.map((c) => [`${c}-weather`, "japan-weather"])),
  ...Object.fromEntries(TW_WEATHER.map((c) => [`${c}-weather`, "taiwan-weather"])),
  "japan-weather": "japan-weather",
  "air-tools": "tool-catalog",
  "japan-guide": "tool-catalog",
  "open-data": "tool-catalog",
  "page.tsx": "tool-catalog",
  // 兩篇旅遊指南共用 japan-travel-guides.ts
  "fukuoka-day-trips": "travel-guides",
  "japan-entry": "travel-guides",
  "opengraph-image.tsx": "tool-catalog",
};
const routeFeature = (slug) => ROUTE_FEATURE[slug] ?? slug;
// 不在 /tools 底下的路由（app 第一層）→ 功能
const PAGE_FEATURE = {
  about: "about", resume: "resume", blog: "blog", "feed.xml": "blog", projects: "projects", travel: "travel", flights: "travel",
  hotels: "travel", airports: "airports", radar: "radar", "radar-data": "radar-data", stats: "stats", "2026": "stats",
  status: "ops", changelog: "ops", colophon: "ops", now: "now", uses: "uses", admin: "admin", demo: "admin", login: "admin",
  reports: "admin", ask: "ai", developers: "developers", mcp: "developers", md: "seo", "llms.txt": "seo", "jump-index.json": "seo",
  sitemap: "seo", "sitemap.ts": "seo", "not-found": "fun", "not-found.tsx": "fun", go: "stats", hire: "about", ai: "policies",
};

// ── 2. 明確規則（regex → 新路徑的函式）。比對 src/ 底下的相對路徑 ──────────
const base = (f) => path.posix.basename(f);
function kindOf(f) {
  if (f.endsWith(".json")) return "data";
  if (f.startsWith("components/") || f.endsWith(".tsx") || f.endsWith(".css")) return "components";
  return "lib";
}

// 單檔規則（優先）
const FILE_RULES = {
  // 共用：頁框外的根文件 → app/_shell（它要組 app/fonts、統計 beacon、在線人數，屬於路由組裝層）
  "components/layout/SiteDocument.tsx": "src/app/_shell/SiteDocument.tsx",
  "components/layout/PolicyPage.tsx": "src/features/policies/components/PolicyPage.tsx",
  "lib/i18n/policy-en.ts": "src/features/policies/lib/policy-en.ts",
  "components/fun/FlowLines.tsx": "src/shared/ui/FlowLines.tsx",
  "components/ui/ContribHeatmap.tsx": "src/features/home/components/ContribHeatmap.tsx",
  "components/ui/ProjectHighlight.tsx": "src/features/projects/components/ProjectHighlight.tsx",
  "components/ui/StatusBadge.tsx": "src/features/projects/components/StatusBadge.tsx",
  "lib/live/github-contrib.ts": "src/features/home/lib/github-contrib.ts",
  // lib/client 裡屬於某個功能的
  "lib/client/food-detect.ts": "src/features/projects/lib/food-detect.ts",
  "lib/client/sky.ts": "src/features/home/lib/sky.ts",
  "lib/client/two-city-times.ts": "src/features/home/lib/two-city-times.ts",
  "lib/client/device-tier.ts": "src/features/home/lib/device-tier.ts",
  "lib/client/usage-tracker.ts": "src/features/stats/lib/usage-tracker.ts",
  "lib/client/not-me.ts": "src/features/stats/lib/not-me.ts",
  // 共用的伺服器端零件
  "lib/data-file.ts": "src/shared/server/data-file.ts",
  "lib/data-file.test.ts": "src/shared/server/data-file.test.ts",
  "lib/format.ts": "src/shared/format.ts",
  "lib/format.test.ts": "src/shared/format.test.ts",
  "lib/live/live-cache.ts": "src/shared/server/live-cache.ts",
  "lib/api/request-guard.ts": "src/shared/server/request-guard.ts",
  "lib/tools/safe-fetch.ts": "src/shared/server/safe-fetch.ts",
  "lib/tdx/client.ts": "src/shared/tdx/client.ts",
  "lib/tdx/attribution.ts": "src/shared/tdx/attribution.ts",
  "lib/tdx/kaohsiung-live.ts": "src/features/kaohsiung-transit-live/lib/kaohsiung-live.ts",
  // 頁面名冊（選單、Ctrl+K、sitemap 共用的純資料）
  "lib/site/tool-registry.ts": "src/shared/registry/tool-registry.ts",
  "lib/site/site-map.ts": "src/shared/registry/site-map.ts",
  "lib/tools/tool-en.ts": "src/shared/registry/tool-en.ts",
  "lib/tools/tool-en-b.ts": "src/shared/registry/tool-en-b.ts",
  "lib/tools/tool-en-customs.ts": "src/shared/registry/tool-en-customs.ts",
  "lib/tools/tool-en-tra.ts": "src/shared/registry/tool-en-tra.ts",
  "lib/tools/tool-en-weather.ts": "src/shared/registry/tool-en-weather.ts",
  "lib/tools/tool-ja.ts": "src/shared/registry/tool-ja.ts",
  "lib/travel/weather-cities.ts": "src/shared/registry/weather-cities.ts",
  "lib/travel/taiwan-cities.ts": "src/shared/registry/taiwan-cities.ts",
  "lib/content/faq/sources.ts": "src/shared/registry/faq-sources.ts",
  "lib/site/next-steps.ts": "src/shared/registry/next-steps.ts",
  // 工具頁共用零件
  "components/tools/ToolNote.tsx": "src/shared/tool-kit/ToolNote.tsx",
  "components/tools/ToolJsonLd.tsx": "src/shared/tool-kit/ToolJsonLd.tsx",
  "components/tools/NextSteps.tsx": "src/shared/tool-kit/NextSteps.tsx",
  "components/tools/CopyText.tsx": "src/shared/tool-kit/CopyText.tsx",
  "components/tools/AdvancedDetails.tsx": "src/shared/tool-kit/AdvancedDetails.tsx",
  "components/live/AutoRefresh.tsx": "src/shared/tool-kit/AutoRefresh.tsx",
  "components/live/CardDownload.tsx": "src/shared/tool-kit/CardDownload.tsx",
  "components/live/BfcacheRefresh.tsx": "src/shared/layout/BfcacheRefresh.tsx",
  "components/live/BuildInfo.tsx": "src/shared/layout/BuildInfo.tsx",
  // 工具目錄（TOOL_DETAILS：每個工具的上線日、一句話、問答、sitemap 子頁）＋問答彙整
  "lib/site/tool-details.ts": "src/features/tool-catalog/lib/tool-details.ts",
  "lib/site/tool-hubs.ts": "src/features/tool-catalog/lib/tool-hubs.ts",
  "lib/site/tools-overview.ts": "src/features/tool-catalog/lib/tools-overview.ts",
  "lib/content/tool-faq.ts": "src/features/tool-catalog/lib/tool-faq.ts",
  "lib/content/tool-faq.test.ts": "src/features/tool-catalog/lib/tool-faq.test.ts",
  "lib/site/dataset-ld.ts": "src/features/tool-catalog/lib/dataset-ld.ts",
  "components/tools/DatasetJsonLd.tsx": "src/features/tool-catalog/components/DatasetJsonLd.tsx",
  "components/tools/ToolFaq.tsx": "src/features/tool-catalog/components/ToolFaq.tsx",
  "components/tools/ToolHubPage.tsx": "src/features/tool-catalog/components/ToolHubPage.tsx",
  "lib/stats/tool-views.ts": "src/features/tool-catalog/lib/tool-views.ts",
  // 首頁
  "lib/site/home-evidence.ts": "src/features/home/lib/home-evidence.ts",
  "lib/site/home-meta.ts": "src/features/home/lib/home-meta.ts",
  "lib/site/home-tools.ts": "src/features/home/lib/home-tools.ts",
  "components/live/FooterLive.tsx": "src/features/home/components/FooterLive.tsx",
  "components/live/VisitorStats.tsx": "src/features/stats/components/VisitorStats.tsx",
  "components/live/Presence.tsx": "src/features/stats/components/Presence.tsx",
  "components/canvas/TravelGlobe.tsx": "src/features/travel/components/TravelGlobe.tsx",
  // 整站輸出（Markdown 版、llms.txt、頁名）
  "lib/content/markdown.ts": "src/features/seo/lib/markdown.ts",
  "lib/content/markdown.test.ts": "src/features/seo/lib/markdown.test.ts",
  "lib/content/page-content.ts": "src/features/seo/lib/page-content.ts",
  "lib/site/page-title.ts": "src/features/seo/lib/page-title.ts",
  // 部落格
  "lib/content/md-html.ts": "src/features/blog/lib/md-html.ts",
  "lib/content/md-html.test.ts": "src/features/blog/lib/md-html.test.ts",
  "lib/content/mdx-options.ts": "src/features/blog/lib/mdx-options.ts",
  "lib/content/mdx-compile.test.ts": "src/features/blog/lib/mdx-compile.test.ts",
  "lib/site/related.ts": "src/features/blog/lib/related.ts",
  "lib/site/giscus.ts": "src/features/blog/lib/giscus.ts",
  // 作品集（projects.ts、mermaid-config、diagram-key 會被 Node 直接執行：檔名不改、彼此留在同一夾）
  "lib/content/projects.ts": "src/features/projects/lib/projects.ts",
  "lib/content/project-outline.ts": "src/features/projects/lib/project-outline.ts",
  "lib/content/project-outline.test.ts": "src/features/projects/lib/project-outline.test.ts",
  "lib/content/project-covers.ts": "src/features/projects/lib/project-covers.ts",
  "lib/content/mermaid-config.ts": "src/features/projects/lib/mermaid-config.ts",
  "lib/content/diagram-key.ts": "src/features/projects/lib/diagram-key.ts",
  "lib/content/tag-en.ts": "src/features/projects/lib/tag-en.ts",
  "lib/content/image-alt.ts": "src/features/projects/lib/image-alt.ts",
  "lib/content/image-alt.json": "src/features/projects/data/image-alt.json",
  "lib/content/en/projects.ts": "src/features/projects/lib/en/projects.ts",
  "lib/content/en/projects.test.ts": "src/features/projects/lib/en/projects.test.ts",
  "lib/content/en/pages.test.ts": "src/features/seo/lib/en-pages.test.ts",
  "lib/content/en/colophon.ts": "src/features/ops/lib/colophon-en.ts",
  "lib/content/en/developers.ts": "src/features/developers/lib/developers-en.ts",
  "components/live/FoodDetectDemo.tsx": "src/features/projects/components/FoodDetectDemo.tsx",
  "lib/ops/bonsai.ts": "src/features/projects/lib/bonsai.ts",
  "components/content/Bonsai.tsx": "src/features/projects/components/Bonsai.tsx",
  // 關於、履歷
  "lib/content/about.ts": "src/features/about/lib/about.ts",
  "lib/content/about.test.ts": "src/features/about/lib/about.test.ts",
  // 公開 API／MCP
  "lib/api/mcp.ts": "src/features/developers/lib/mcp.ts",
  "lib/api/openapi.ts": "src/features/developers/lib/openapi.ts",
  "lib/api/public-api.ts": "src/features/developers/lib/public-api.ts",
  "lib/api/radar.ts": "src/features/radar/lib/radar-api.ts",
  "lib/admin/radar-csv.ts": "src/features/radar-data/lib/radar-csv.ts",
  // 統計
  "lib/stats/presence.ts": "src/features/stats/lib/presence.ts",
  "lib/stats/year-review.ts": "src/features/stats/lib/year-review.ts",
  // 即時資料：各自的功能
  "lib/live/now-live.ts": "src/features/now/lib/now-live.ts",
  "lib/live/live-stream.ts": "src/features/now/lib/live-stream.ts",
  "lib/live/spotify.ts": "src/features/now/lib/spotify.ts",
  "lib/live/spotify-top.ts": "src/features/now/lib/spotify-top.ts",
  "components/live/SpotifyNowPlaying.tsx": "src/features/now/components/SpotifyNowPlaying.tsx",
  "components/live/SpotifyTop.tsx": "src/features/now/components/SpotifyTop.tsx",
  "lib/live/jpy-rate.ts": "src/features/jpy/lib/jpy-rate.ts",
  "lib/live/jpy-rate-guard.ts": "src/features/jpy/lib/jpy-rate-guard.ts",
  "components/live/JpyRateLive.tsx": "src/features/jpy/components/JpyRateLive.tsx",
  "lib/live/weather.ts": "src/features/japan-weather/lib/weather.ts",
  "lib/live/metar.ts": "src/features/metar/lib/metar-live.ts",
  "lib/live/air-quality.ts": "src/features/now/lib/air-quality.ts",
  "components/live/AirQualityLive.tsx": "src/features/now/components/AirQualityLive.tsx",
  "lib/live/board-match.ts": "src/features/airports/lib/board-match.ts",
  "lib/live/countdown.ts": "src/features/radar/lib/countdown.ts",
  "lib/live/radar-map/aviation.json": "src/features/radar/data/radar-map/aviation.json",
  "lib/live/radar-map/coast.json": "src/features/radar/data/radar-map/coast.json",
  "lib/live/radar-map/counties.json": "src/features/radar/data/radar-map/counties.json",
  "components/live/radar-blips.test.ts": "src/features/radar/components/radar-blips.test.ts",
  // 旅行頁（飛行紀錄、飯店、旅行地圖）
  "lib/travel/flights.ts": "src/features/travel/lib/flights.ts",
  "lib/travel/hotels.ts": "src/features/travel/lib/hotels.ts",
  "lib/travel/travel.ts": "src/features/travel/lib/travel.ts",
  "lib/travel/travel-en.ts": "src/features/travel/lib/travel-en.ts",
  "lib/travel/aircraft.ts": "src/features/travel/lib/aircraft.ts",
  "lib/travel/airline-icao-en.ts": "src/features/travel/lib/airline-icao-en.ts",
  // 機場（小港看板、延誤、各機場頁）
  "lib/travel/airport-board.ts": "src/features/airports/lib/airport-board.ts",
  "lib/travel/airport-delays.ts": "src/features/airports/lib/airport-delays.ts",
  "lib/travel/airport-delay-recorder.ts": "src/features/airports/lib/airport-delay-recorder.ts",
  "lib/travel/airport-en.ts": "src/features/airports/lib/airport-en.ts",
  "lib/travel/board-en.ts": "src/features/airports/lib/board-en.ts",
  "lib/travel/board-ja.ts": "src/features/airports/lib/board-ja.ts",
  "lib/travel/khh-faq.ts": "src/features/airports/lib/khh-faq.ts",
  "lib/travel/khh-flights.ts": "src/features/airports/lib/khh-flights.ts",
  "lib/travel/khh-punctuality.ts": "src/features/airports/lib/khh-punctuality.ts",
  "lib/travel/khh-weather.ts": "src/features/airports/lib/khh-weather.ts",
  // 日本天氣（13 城＋每月頁、氣候資料、日出日落、穿搭）
  "lib/travel/fukuoka-climate.ts": "src/features/japan-weather/lib/fukuoka-climate.ts",
  "lib/travel/city-guide.ts": "src/features/japan-weather/lib/city-guide.ts",
  "lib/travel/city-guide-en.ts": "src/features/japan-weather/lib/city-guide-en.ts",
  "lib/travel/outfit.ts": "src/features/japan-weather/lib/outfit.ts",
  "lib/travel/sun.ts": "src/features/japan-weather/lib/sun.ts",
  "lib/travel/sun-text.ts": "src/features/japan-weather/lib/sun-text.ts",
  "lib/travel/sun-naoj-2026.json": "src/features/japan-weather/data/sun-naoj-2026.json",
  "lib/travel/climate-data.json": "src/features/japan-weather/data/climate-data.json",
  "lib/travel/jma-normals.json": "src/features/japan-weather/data/jma-normals.json",
  "lib/travel/route-weather-links.ts": "src/features/japan-weather/lib/route-weather-links.ts",
  "lib/live/route-cards.ts": "src/features/japan-weather/lib/route-cards.ts",
  "components/tools/SunStrip.tsx": "src/features/japan-weather/components/SunStrip.tsx",
  "components/tools/route-weather/AnswerLayout.tsx": "src/features/japan-weather/components/route-weather/AnswerLayout.tsx",
  "components/tools/route-weather/cards.tsx": "src/features/japan-weather/components/route-weather/cards.tsx",
  "components/tools/route-weather/CityFlightCard.tsx": "src/features/japan-weather/components/route-weather/CityFlightCard.tsx",
  "components/tools/route-weather/RouteCards.tsx": "src/features/japan-weather/components/route-weather/RouteCards.tsx",
  "lib/content/faq/fukuoka-weather.ts": "src/features/japan-weather/lib/faq-fukuoka.ts",
  "lib/content/faq/osaka-weather.ts": "src/features/japan-weather/lib/faq-osaka.ts",
  "lib/content/faq/tokyo-weather.ts": "src/features/japan-weather/lib/faq-tokyo.ts",
  "lib/content/faq/japan-weather.ts": "src/features/japan-weather/lib/faq.ts",
  // 櫻花、滑雪
  "lib/travel/sakura.ts": "src/features/sakura/lib/sakura.ts",
  "lib/travel/sakura-faq.ts": "src/features/sakura/lib/sakura-faq.ts",
  "lib/travel/ski-faq.ts": "src/features/ski-weather/lib/ski-faq.ts",
  "lib/travel/ski-resorts.ts": "src/features/ski-weather/lib/ski-resorts.ts",
  // 航線（機場距離＝熱門航線、時刻表、飛行時間）
  "lib/tools/flight-calc.ts": "src/features/airport-distance/lib/flight-calc.ts",
  "lib/tools/popular-routes.ts": "src/features/airport-distance/lib/popular-routes.ts",
  "lib/tools/popular-routes-ja.ts": "src/features/airport-distance/lib/popular-routes-ja.ts",
  "lib/tools/air-schedule.ts": "src/features/airport-distance/lib/air-schedule.ts",
  "lib/tools/route-flights.ts": "src/features/airport-distance/lib/route-flights.ts",
  "lib/tools/route-timetable.ts": "src/features/airport-distance/lib/route-timetable.ts",
  // 日本假日
  "lib/tools/jp-holidays.ts": "src/features/jp-holidays/lib/jp-holidays.ts",
  "lib/tools/tw-jp-holidays.ts": "src/features/jp-holidays/lib/tw-jp-holidays.ts",
  "lib/tools/japan-tax.ts": "src/features/japan-tax/lib/japan-tax.ts",
  "lib/tools/plug-check.ts": "src/features/plug-check/lib/plug-check.ts",
  "lib/tools/kanji-jp.ts": "src/features/kanji-jp/lib/kanji-jp.ts",
  "lib/tools/metar.ts": "src/features/metar/lib/metar.ts",
  "lib/tools/intercity-bus.ts": "src/features/intercity-bus/lib/intercity-bus.ts",
  "lib/tools/intercity-bus-rail.ts": "src/features/intercity-bus/lib/intercity-bus-rail.ts",
  "lib/tools/intercity-bus-answers.ts": "src/features/intercity-bus/lib/intercity-bus-answers.ts",
  "lib/tools/new-year-holiday.ts": "src/features/new-year-holiday-2027/lib/new-year-holiday.ts",
  "lib/tools/sapporo-snow-festival.ts": "src/features/sapporo-snow-festival/lib/sapporo-snow-festival.ts",
  "lib/tools/robots.ts": "src/features/ai-crawlers/lib/robots.ts",
  "lib/travel/aviation-stats.ts": "src/features/air-travel-stats/lib/aviation-stats.ts",
  "lib/travel/aviation-stats.json": "src/features/air-travel-stats/data/aviation-stats.json",
  "lib/travel/japan-intercity.ts": "src/features/japan-intercity/lib/japan-intercity.ts",
  "lib/content/faq/air-tools.ts": "src/features/tool-catalog/lib/faq-air-tools.ts",
  "lib/content/faq/japan-guide.ts": "src/features/tool-catalog/lib/faq-japan-guide.ts",
  "lib/content/faq/open-data.ts": "src/features/tool-catalog/lib/faq-open-data.ts",
  "lib/content/faq/fukuoka-day-trips.ts": "src/features/travel-guides/lib/faq-day-trips.ts",
  "lib/content/faq/japan-entry.ts": "src/features/travel-guides/lib/faq-japan-entry.ts",
  "lib/content/faq/tra.ts": "src/features/tra/lib/tra-faq.ts",
  "lib/content/faq/tra-ja.ts": "src/features/tra/lib/faq-ja.ts",
  "lib/content/faq/thsr-ja.ts": "src/features/thsr/lib/faq-ja.ts",
  "lib/tools/airport-city.ts": "src/features/airport-to-city/lib/airport-city.ts",
  "lib/tools/direct-flights-japan.ts": "src/features/direct-flights-japan/lib/direct-flights-japan.ts",
  "lib/tools/timestamp.ts": "src/features/timestamp/lib/timestamp.ts",
  "lib/tools/yen-card.ts": "src/features/jpy/lib/yen-card.ts",
  "lib/travel/climate-en.ts": "src/features/japan-month/lib/climate-en.ts",
  "lib/travel/japan-month.ts": "src/features/japan-month/lib/japan-month.ts",
  "lib/travel/japan-month-en.ts": "src/features/japan-month/lib/japan-month-en.ts",
  "lib/travel/climate-ja.ts": "src/features/japan-weather/lib/climate-ja.ts",
  "lib/travel/taiwan-weather.ts": "src/features/taiwan-weather/lib/taiwan-weather.ts",
  "lib/travel/taiwan-normals.json": "src/features/taiwan-weather/data/taiwan-normals.json",
  "components/tools/CityMonthPage.tsx": "src/features/japan-weather/components/CityMonthPage.tsx",
  "components/tools/CityWeatherPage.tsx": "src/features/japan-weather/components/CityWeatherPage.tsx",
  "components/tools/JpyHeadline.tsx": "src/features/jpy/components/JpyHeadline.tsx",
  // 用法跟範例共用一個檔的測試
  "lib/tools/direct-flights-japan.test.ts": "src/features/direct-flights-japan/lib/direct-flights-japan.test.ts",
  "lib/travel/japan-month-en.test.ts": "src/features/japan-month/lib/japan-month-en.test.ts",
  // 跨很多功能的一致性測試（名冊 vs 各工具資料）：放工具目錄
  "lib/site/tool-registry.test.ts": "src/features/tool-catalog/lib/tool-registry.test.ts",
  "lib/tools/tool-ja.test.ts": "src/features/tool-catalog/lib/tool-ja.test.ts",
  "lib/tools/en-tools-b.test.ts": "src/features/tool-catalog/lib/en-tools-b.test.ts",
  "lib/site/sitemap-coverage.test.ts": "src/features/seo/lib/sitemap-coverage.test.ts",
  // 交通工具共用的版面零件（高鐵、台鐵、捷運、客運、高雄即時都用）
  "lib/client/track.ts": "src/shared/client/track.ts",
};

// 整夾規則：舊前綴 → 新前綴（保留子路徑）
const DIR_RULES = [
  ["components/ui/", "src/shared/ui/"],
  ["components/layout/", "src/shared/layout/"],
  ["components/transport/", "src/shared/transport/"],
  ["lib/client/", "src/shared/client/"],
  ["lib/i18n/", "src/shared/i18n/"],
  ["lib/site/", "src/shared/site/"],
  ["components/sections/", "src/features/home/components/"],
  ["components/canvas/", "src/features/home/components/canvas/"],
  ["components/fun/", "src/features/fun/components/"],
  ["components/admin/", "src/features/admin/components/"],
  ["lib/admin/", "src/features/admin/lib/"],
  ["lib/ai/", "src/features/ai/lib/"],
  ["components/ask/", "src/features/ai/components/"],
  ["lib/stats/", "src/features/stats/lib/"],
  ["components/stats/", "src/features/stats/components/"],
  ["lib/ops/", "src/features/ops/lib/"],
  ["lib/radar-data/", "src/features/radar-data/lib/"],
  ["components/radar/RadarDataView", "src/features/radar-data/components/RadarDataView"],
  ["components/radar/RadarKeyPanel", "src/features/radar-data/components/RadarKeyPanel"],
  ["components/radar/", "src/features/radar/components/"],
  ["components/live/Radar", "src/features/radar/components/Radar"],
  ["components/live/AtcMeter", "src/features/radar/components/AtcMeter"],
  ["components/live/IdleCarousel", "src/features/radar/components/IdleCarousel"],
  ["components/live/PlaneSilhouette", "src/features/radar/components/PlaneSilhouette"],
  ["lib/live/radar-", "src/features/radar/lib/radar-"],
  ["lib/live/rare-today", "src/features/radar/lib/rare-today"],
  ["lib/live/aircraft-dex", "src/features/radar/lib/aircraft-dex"],
  ["lib/content/blog", "src/features/blog/lib/blog"],
  // 已經是「一個功能一夾」的：功能名＝工具網址 slug
  ["components/bus/", "src/features/intercity-bus/components/"],
  ["components/election/", "src/features/election-map/components/"],
  ["lib/election/", "src/features/election-map/lib/"],
  ["components/water/", "src/features/water-hardness/components/"],
  ["lib/water/", "src/features/water-hardness/lib/"],
  ["lib/accidents/", "src/features/kaohsiung-accidents/lib/"],
  ["components/transit/", "src/features/kaohsiung-transit-live/components/"],
  ["lib/transit/", "src/features/kaohsiung-transit-live/lib/"],
  ...["freeway", "japan-earthquake", "japan-intercity", "jr-pass", "koyo", "luggage-rules", "mrt", "my-trip", "power-bank", "taiwan-customs", "thsr", "tra"].flatMap((f) => [
    [`components/${f}/`, `src/features/${f}/components/`],
    [`lib/${f}/`, `src/features/${f}/lib/`],
  ]),
];

// components/content 的頁面視圖：照檔名 → 功能
const CONTENT_VIEW = {
  AboutView: "about", ResumeView: "resume", UsesView: "uses", NowView: "now", NowLive: "now", AirportsView: "airports",
  KhhFlightsView: "airports", KhhFlightSearch: "airports", KhhToday: "airports", BlogIndex: "blog", BlogSearch: "blog",
  Comments: "blog", "post-mdx": "blog", PostEnd: "blog", PostFeedback: "blog", PostToc: "blog", PostTocClient: "blog",
  PostTranslate: "blog", RelatedLinks: "blog", ChangelogView: "ops", ColophonView: "ops", StatusView: "ops",
  DevelopersView: "developers", FlightsView: "travel", HotelsView: "travel", HotelMap: "travel", RouteMap: "travel",
  RouteMapDots: "travel", TravelView: "travel", ProjectDetailView: "projects", ProjectsView: "projects",
  ArchitectureDiagram: "projects", DiagramFrame: "projects", MermaidDiagram: "projects", RadarView: "radar", ZukanView: "radar",
  StatsView: "stats", YearView: "stats",
};

// ── 3. 自動歸屬：哪些路由（換算成功能）會用到這個檔 ──────────────────────
const graph = JSON.parse(fs.readFileSync(process.argv.find((a) => a.endsWith(".json") && a.includes("graph")) ?? path.join(import.meta.dirname, "graph.json"), "utf8"));

function areaOf(f) {
  let m;
  if ((m = f.match(/^src\/app\/(?:\(zh\)\/|en\/|ja\/)?tools\/([^/]+)/))) return routeFeature(m[1]);
  if ((m = f.match(/^src\/app\/(?:\(zh\)\/|en\/|ja\/)?([^/]+)/))) return PAGE_FEATURE[m[1]] ?? "app:" + m[1];
  return null;
}

export function buildMap() {
  const files = [...walk("src/lib"), ...walk("src/components")].map((f) => f.slice(4));
  const map = {};
  const assign = (f, to) => (map["src/" + f] = to);
  for (const f of files) {
    if (FILE_RULES[f]) { assign(f, FILE_RULES[f]); continue; }
    // 測試檔最後再處理：跟著它測的那支走
    if (/\.test\.tsx?$/.test(f)) continue;
    const cv = f.match(/^components\/content\/(?:project\/)?([^/.]+)\.tsx$/);
    if (cv && CONTENT_VIEW[cv[1]]) { assign(f, p("src/features", CONTENT_VIEW[cv[1]], "components", f.startsWith("components/content/project/") ? "project" : "", base(f))); continue; }
    if (f.startsWith("components/content/project/")) { assign(f, p("src/features/projects/components/project", base(f))); continue; }
    const faq = f.match(/^lib\/content\/faq\/([^/]+)\.ts$/);
    if (faq) { assign(f, p("src/features", routeFeature(faq[1]), "lib", "faq.ts")); continue; }
    const dir = DIR_RULES.find(([from]) => f.startsWith(from));
    if (dir) {
      const rest = f.slice(dir[0].length);
      // json 一律放 data/
      if (f.endsWith(".json") && dir[1].includes("/features/")) {
        assign(f, dir[1].replace(/\/(lib|components)\/$/, "/data/") + rest);
      } else assign(f, dir[1] + rest);
      continue;
    }
  }
  // 剩下的：先處理非測試檔，照使用者推導
  const pending = files.filter((f) => !map["src/" + f]);
  const by = (f) => (graph.out["src/" + f]?.by ?? []).filter((b) => !/\.test\.tsx?$/.test(b));
  const owners = (f, seen = new Set()) => {
    if (seen.has(f)) return new Set();
    seen.add(f);
    const res = new Set();
    for (const b of by(f)) {
      const a = areaOf(b);
      if (a) { res.add(a); continue; }
      const rel = b.slice(4);
      const mapped = map[b];
      const fm = mapped?.match(/^src\/features\/([^/]+)\//);
      if (fm) { res.add(fm[1]); continue; }
      if (mapped?.startsWith("src/shared/")) { res.add("shared"); continue; }
      if (b.startsWith("src/lib/") || b.startsWith("src/components/")) for (const o of owners(rel, seen)) res.add(o);
      else res.add("other:" + b);
    }
    return res;
  };
  const unresolved = [];
  for (let round = 0; round < 6; round++) {
    for (const f of pending) {
      if (map["src/" + f] || /\.test\.tsx?$/.test(f)) continue;
      const o = [...owners(f)];
      if (o.length === 1 && !o[0].startsWith("app:") && !o[0].startsWith("other:") && o[0] !== "shared") {
        const sub = f.match(/^components\/tools\/(pages|panels|overview)\//) ? "" : "";
        assign(f, p("src/features", o[0], kindOf(f), sub, base(f)));
      }
    }
  }
  for (const f of pending) {
    if (map["src/" + f] || /\.test\.tsx?$/.test(f)) continue;
    unresolved.push(f + "  <=  " + [...owners(f)].join(" "));
  }
  // 測試檔：跟著同名的檔；沒有同名的跟著它 import 的第一個 src 檔
  for (const f of files.filter((x) => /\.test\.tsx?$/.test(x) && !map["src/" + x])) {
    const subject = f.replace(/\.(browser\.)?test\.tsx?$/, "");
    const cand = [".ts", ".tsx"].map((e) => "src/" + subject + e).find((s) => map[s]);
    if (cand) { assign(f, p(path.posix.dirname(map[cand]), base(f))); continue; }
    const imps = (graph.out["src/" + f]?.imports ?? []).filter((x) => map[x] && x !== "src/" + f);
    const feats = imps.map((x) => map[x].match(/^src\/(features\/[^/]+|shared)\//)?.[0]).filter(Boolean);
    if (feats.length) {
      // 用到最多的那個功能
      const count = {};
      for (const x of feats) count[x] = (count[x] ?? 0) + 1;
      const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
      const firstInTop = imps.find((x) => map[x].startsWith(top));
      assign(f, p(path.posix.dirname(map[firstInTop]), base(f)));
    } else unresolved.push(f + "  (test, no subject)");
  }
  return { map, unresolved };
}

if (import.meta.main ?? process.argv[1]?.endsWith("build-features-map.mjs")) {
  const { map, unresolved } = buildMap();
  // 新路徑撞名檢查
  const seen = {};
  const dup = [];
  for (const [from, to] of Object.entries(map)) {
    if (seen[to]) dup.push(`${to} <= ${seen[to]} , ${from}`);
    seen[to] = from;
  }
  console.log(`${Object.keys(map).length} 個檔有歸屬；沒歸屬 ${unresolved.length}；撞名 ${dup.length}`);
  for (const u of unresolved) console.log("  ? " + u);
  for (const d of dup) console.log("  ! " + d);
  if (!process.argv.includes("--check")) {
    const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(OUT, JSON.stringify(sorted, null, 2) + "\n");
  }
  if (unresolved.length || dup.length) process.exitCode = 1;
}

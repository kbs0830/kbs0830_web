import type { Route } from "next";

// 雙語版的語言設定（2026-12-01，待辦 A4）。中文是預設、網址沒有前綴；英文在 /en 底下、只有翻好的頁面才有。
// 網址結構：中文頁面在 app/(zh)/（路由群組，網址不變）、英文在 app/en/，各自一個 root layout（<html lang> 由伺服器輸出）。
// 沒用 i18n 套件：只有兩種語言、幾乎沒有複數，而且刻意不依瀏覽器語言轉址（Googlebot 不帶 Accept-Language，轉址會讓中文頁從索引消失）。
// 這支 client 也會 import（選單、頁尾的語言切換），不要在這裡 import projects.ts 這類大檔。

// 2026-12-02 日文版第一階段（/ja，待辦「日文版（先做旅行工具）」）：第三種語言。日文只做跟日本有關、日本人也會搜的旅行工具＋精簡首頁，
// 其他頁沒有日文版（導覽連到英文或中文版並標清楚語言，不做假的日文頁）。
export const LOCALES = ["zh-Hant", "en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_INFO: Record<Locale, { htmlLang: string; hreflang: string; ogLocale: string; label: string }> = {
  "zh-Hant": { htmlLang: "zh-Hant", hreflang: "zh-Hant", ogLocale: "zh_TW", label: "中文" },
  en: { htmlLang: "en", hreflang: "en", ogLocale: "en_US", label: "English" },
  ja: { htmlLang: "ja", hreflang: "ja", ogLocale: "ja_JP", label: "日本語" },
};

// 有英文版的中文網址。作品頁全部都有（features/projects/lib/en/projects.ts 的型別保證每個作品都翻了），所以用規則判斷、不列清單；
// 新增英文頁時加一條，並記得在 app/en/ 底下建頁面、sitemap 會自動跟上（shared/i18n/seo.ts）。
// 這支會進 client、不能在執行時讀 src/app，所以手寫；shared/i18n/routes.test.ts 掃 src/app/en、ja 兩個方向比對，漏登記或登記了沒頁面都會紅（2026-12-07）。
// 作品頁：hidden 的作品中英文都是 404（sitemap 只列看得到的），所以這裡用規則就好
// 2026-12-01 第三階段：/now、/uses、/developers、/colophon
const HAS_ENGLISH: RegExp[] = [
  /^\/$/,
  /^\/resume$/,
  /^\/projects\/[^/]+$/,
  /^\/(projects|about)$/, // 2026-12-07 首頁改版第二批：全部作品、完整自介（以前是 307 回首頁錨點）
  /^\/(now|uses|developers|colophon)$/,
  // 2026-12-02 小工具 B 組（工具 A 組、其他頁各自在下面加一條）
  /^\/tools\/(japan-tax|jp-holidays|jpy|kanji-jp|kaohsiung-accidents|metar|plug-check|sakura|taiwan-fukuoka)$/,
  /^\/tools\/flight-number$/, // 班號查詢（2026-12-10）
  /^\/tools\/taiwan-customs$/, // 回台灣入境免稅額檢查英文版（2026-12-08，給入境台灣的外國旅客）
  /^\/tools\/japan-compare$/, // 春節／228 去日本哪個城市比較器（2026-12-15，中英日；日本のメディアや旅行者にも）
  /^\/tools\/leave-planner$/, // 台灣請假攻略 × 日本連假人潮（2026-12-10，中英文；沒有日文版：目標是排假的台灣上班族）
  // 2026-12-02 其他公開頁：說明頁、年度回顧、接案、問我、更新紀錄、旅行紀錄、機場、雷達、訪客分析、維運狀態
  // （/radar/cards 是站長用圖卡工具、noindex、圖是中文社群圖卡，不做英文）
  /^\/(privacy|cookies|terms|accessibility|license|ai|security)$/,
  /^\/(2026|hire|ask|changelog|flights|hotels|travel)$/,
  /^\/airports(\/khh)?$/,
  /^\/(radar(\/zukan)?|stats|status)$/,
  // 2026-12-02 小工具英文版（工具頁 A 組；各組自己加一行，不要合併成一行免得衝突）。airport-distance 含 /[route] 子頁（70 頁）
  // 2026-12-02 旅遊指南（日本入境懶人包、福岡一日遊交通）
  /^\/tools\/(japan-entry|japan-new-year)$/,
  /^\/tools\/fukuoka-day-trips$/, // 只剩英文版（2026-12-10：中文版併進 /tools/japan-intercity#fukuoka、308；英文版先留著，見 EN_ONLY_TOOL_PAGES）
  /^\/tools\/sapporo-snow-festival$/, // 2027 札幌雪祭 × 春節（2026-12-02）
  /^\/tools\/water-hardness$/, // 台灣自來水硬度地圖（2026-12-02）
  /^\/tools\/(ai-crawlers|air-travel-stats|airport-distance|area|csp)$/,
  /^\/tools\/mrt$/, // 捷運：站號、月台、平行轉乘（一頁三分頁，2026-12-02）
  /^\/tools\/airport-distance\/[^/]+$/,
  /^\/tools\/direct-flights-japan\/(tpe|tsa|khh|rmq|tnn)$/, // 從台灣各機場直飛日本總表（2026-12-02）
  // 2026-12-02 日本機場到市區（總覽＋7 個機場頁）
  /^\/tools\/airport-to-city(\/[^/]+)?$/,
  /^\/tools\/(flight-poster|timestamp|vram)$/,
  /^\/tools\/intercity-bus$/, // 國道客運（單一頁面，2026-12-02）
  // 2026-12-02 租屋初期費用、羅馬字、排程工作 XML
  /^\/tools\/rent-cost$/,
  /^\/tools\/japan-home-cost$/, // 日本買房・持有成本試算（2026-12-10）
  // 2026-12-02 日本城市天氣＋每月穿搭（9 城各 1＋12 頁；城市名單跟 shared/registry/weather-cities.ts 一致，weather-cities.test 會擋）
  /^\/tools\/(fukuoka|osaka|tokyo|sapporo|okinawa|kyoto|nagoya|hiroshima|sendai|kumamoto|kagoshima|hakodate|kanazawa|okayama|yonago|miyazaki|saga|takamatsu|matsuyama|niigata)-weather(\/([1-9]|1[0-2]))?$/,
  // 2026-12-02 滑雪場天氣（總覽＋4 個雪場；雪場名單跟 features/ski-weather/lib/ski-resorts.ts 一致，ski-resorts.test 會擋）
  /^\/tools\/ski-weather(\/(niseko|hakuba|zao|karuizawa))?$/,
  /^\/tools\/japan-month(\/([1-9]|1[0-2]))?$/, // 日本幾月去：索引＋12 個月（2026-12-09，GSC 英文月份天氣字群；寫給外國旅客，不是直譯）
  /^\/tools\/thsr$/, // 高鐵待避、交會查詢、車次編號（2026-12-02）
  /^\/tools\/japan-weather$/, // 日本天氣穿搭總覽（2026-12-02，9 城合成一個入口）
  /^\/tools$/, // 英文工具總覽 /en/tools（2026-12-03 包 B；之前 307 到 /en#home-tools）
  // 2026-12-02 台鐵小工具（三合一）
  /^\/tools\/tra$/,
];

// 有日文版的中文網址（2026-12-02）：旅行工具＋首頁。跟 HAS_ENGLISH 同一個做法——新增日文頁時在這裡加一條，
// sitemap、hreflang、選單與頁尾的語言切換、`localeHref` 都跟著這份。每月天氣頁的月份是 1～12。
const HAS_JAPANESE: RegExp[] = [
  /^\/$/,
  /^\/tools\/(jpy|japan-tax|jp-holidays|plug-check|taiwan-fukuoka|sakura)$/,
  /^\/tools\/rent-cost$/,
  /^\/tools\/japan-compare$/, // 都市比較（2026-12-15；英文版は HAS_ENGLISH）
  /^\/tools\/japan-stays$/, // 台湾からの旅行者の宿泊マップ（2026-12-15；英文版なし。観光庁の統計を日本のメディア・研究者にも見てもらうため）
  /^\/tools\/power-bank$/, // モバイルバッテリー機内持込み（2026-12-08；英文版なし）
  /^\/tools\/taiwan-customs$/, // 台湾入国の免税範囲（2026-12-08；英文版は HAS_ENGLISH）
  /^\/tools\/(thsr|tra)$/, // 台湾新幹線（高鉄）・台鉄の料金と乗り方（2026-12-09；日本人向けに書き直した別内容。中英文版の待避・交會ツールは訳していない）
  /^\/tools\/japan-weather$/, // 日本天氣穿搭總覽（2026-12-02）
  /^\/tools\/(taipei|taichung|kaohsiung)-weather(\/([1-9]|1[0-2]))?$/, // 台北・台中・高雄天氣穿搭（2026-12-08，給來台灣的日本人；沒有英文版，名單跟 shared/registry/taiwan-cities.ts 一致）
  /^\/tools\/(fukuoka|osaka|tokyo|sapporo|okinawa|kyoto|nagoya|hiroshima|sendai|kumamoto|kagoshima|hakodate|kanazawa|okayama|yonago|miyazaki|saga|takamatsu|matsuyama|niigata)-weather(\/([1-9]|1[0-2]))?$/, // 城市名單跟 shared/registry/weather-cities.ts 一致（weather-cities.test 會擋）
  // 機場距離：日本出發、到台灣的那幾條（日本人查「福岡 台北 飛行時間」）；去程（台灣→日本）只有中英文
  /^\/tools\/airport-distance\/(fuk|nrt|hnd|kix|ngo|cts|oka|sdj|hij|kmj|koj|kmq|okj|tak|hkd|akj|toy|ygj|kmi|hsg|myj|kij)-(tpe|tsa|khh|rmq|tnn)$/,
  /^\/tools$/,
];

// 有英文版的文章（2026-12-01，待辦 A5）：只挑幾篇翻，所以是清單不是規則。內容在 content/blog-en/<slug>.mdx（slug 跟中文那篇一樣）。
// 這支 client 也會 import、不能讀資料夾，所以手動列；features/blog/lib/blog-en.test.ts 會擋「清單跟資料夾不一致」。
// 新增一篇英文文章＝放檔案＋在這裡加一行（sitemap、hreflang、llms.txt、英文 RSS、Markdown 版都跟著這份清單）
export const EN_POSTS: readonly string[] = [
  "a21s-buttons-dark-mode",
  "ai-alt-text-hallucination",
  "ask-log-without-collecting-personal-data",
  "axe-opacity-contrast",
  "bilingual-two-root-layouts",
  "blog-env-500",
  "chinese-tag-404",
  "ci-polluted-stats",
  "cjk-title-line-break",
  "codebase-health-check-node26-tailwind4",
  "cron-jwt-tunnel-config-tools",
  "csp-cloudflare-injected",
  "css-scroll-driven-navbar-back-to-top",
  "css-warning-flooded-ci-runner",
  "deploy-from-clean-worktree",
  "details-progressive-disclosure",
  "direct-flights-table-only-what-data-has",
  "diy-adsb-receiver-raspberry-pi-rtl-sdr",
  "election-map-config-driven",
  "election-map-modular-2028",
  "election-map-open-data-pitfalls",
  "election-map-population-structure",
  "election-map-static-to-react",
  "food-detection-in-browser-onnx-runtime",
  "galaxy-a21s-real-phone-testing",
  "generated-seo-pages-honest-numbers",
  "gov-open-data-air-travel-stats",
  "great-circle-flight-poster-antimeridian",
  "holidays-squawk-contrast-tools",
  "japan-travel-tools-official-data-stale-dates",
  "japan-travel-tools-refund-voltage-card",
  "kaohsiung-traffic-accidents-bad-coordinates",
  "lighthouse-wcag-contrast",
  "local-ai-ask-small-model-knowledge-base",
  "local-ai-embedding-search-404-mcp",
  "local-ai-ollama-gemma-chat-api",
  "mdx-compile-check-before-deploy",
  "mobile-blank-space-orphan-scan",
  "mobile-sweep-dangling-dots-suspense-cls",
  "multiple-ai-sessions-one-folder",
  "next-16-4-experiments-measured",
  "next-16-5-rc-vs-16-4-6",
  "nextjs-cache-components-traps",
  "nextjs-on-request-error-and-warmup",
  "nextjs-params-promise-trap",
  "node26-pnpm12-upgrade-on-a-live-desktop",
  "overflow-320-every-page",
  "overflow-check-after-every-deploy",
  "private-doc-qa-small-corpus-threshold",
  "radar-ai-daily-report-numbers-by-code",
  "radar-live-phone-viewers",
  "radar-live-stream-delayed-positions",
  "raspberry-pi-radar-keeps-disappearing",
  "rtx-3070-local-llm-benchmark",
  "school-ai-api-terms",
  "service-worker-offline-blog-network-first",
  "sqlite-fts5-trigram-chinese-search",
  "sqlite-wal-vacuum-into-backup",
  "squawk-7500-7600-7700-meaning",
  "tailwind-v4-bracket-var",
  "taiwan-japan-flight-time-both-directions",
  "task-scheduler-72-hours",
  "tools-search-and-timezone-no-library",
  "tunnel-down-four-days",
  "turbopack-cache-poisoned-deploy",
  "typescript-7-alongside-typescript-eslint",
  "visitor-stats-bot-pollution",
  "vscode-locks-next",
  "worktree-deploy-aftermath",
];

/** 只有中英兩種文案的舊元件（尚未做日文）查表用：日文頁一律當英文版以外的退回中文——這些元件不會放在日文頁上 */
export const biLocale = (l: Locale): "zh-Hant" | "en" => (l === "en" ? "en" : "zh-Hant");

/** 這個中文網址有沒有英文版 */
export function hasEnglish(zhPath: string): boolean {
  if (zhPath === "/blog") return EN_POSTS.length > 0;
  const post = /^\/blog\/([^/]+)$/.exec(zhPath)?.[1];
  if (post) return EN_POSTS.includes(post);
  return HAS_ENGLISH.some((re) => re.test(zhPath));
}

/** 這個中文網址有沒有日文版（/tools 只有日文版的旅行工具一覽，中文那頁本來就有） */
export function hasJapanese(zhPath: string): boolean {
  return HAS_JAPANESE.some((re) => re.test(zhPath));
}

/** 中文網址 → 英文網址（沒有英文版回 null） */
export function englishPath(zhPath: string): Route | null {
  if (!hasEnglish(zhPath)) return null;
  return (zhPath === "/" ? "/en" : `/en${zhPath}`) as Route;
}

/** 中文網址 → 日文網址（沒有日文版回 null） */
export function japanesePath(zhPath: string): Route | null {
  if (!hasJapanese(zhPath)) return null;
  return (zhPath === "/" ? "/ja" : `/ja${zhPath}`) as Route;
}

/** 中文版已經併進別頁（308）、只剩英文頁的網址：中文網址 → 中文該去的頁（2026-12-10 /tools 整理）。
 *  這些頁不寫 hreflang（只剩一種語言，寫了會指向轉址頁、seo-audit 擋），語言切換的「中文」直接連到併進去的那頁 */
export const ZH_MOVED: Readonly<Record<string, string>> = { "/tools/fukuoka-day-trips": "/tools/japan-intercity#fukuoka" };

/** 英文或日文網址 → 中文網址（有英文／日文頁一定有對應的中文頁） */
export function chinesePath(path: string): Route {
  const rest = path.replace(/^\/(?:en|ja)(?=\/|$)/, "");
  return (rest || "/") as Route;
}

/** 從網址判斷語言 */
export function localeOf(path: string): Locale {
  if (/^\/en(\/|$)/.test(path)) return "en";
  if (/^\/ja(\/|$)/.test(path)) return "ja";
  return "zh-Hant";
}

/** 各語言的首頁網址 */
export const homeHref = (locale: Locale): Route => (locale === "en" ? "/en" : locale === "ja" ? "/ja" : "/") as Route;

/** 站內連結：英文頁裡、目標有英文版就連英文版，沒有就連中文頁；日文頁先找日文版、再找英文版、最後中文頁
 *  （呼叫端可以用 {@link landingLocale} 知道連到哪種語言，決定要不要標「中文」「English」） */
export function localeHref(locale: Locale, zhPath: Route): Route {
  if (locale === "zh-Hant") return zhPath;
  // 中間值一律當 string：Route 聯集很大，三元會做子型別化簡，頁數一多 TS2590（2026-12-02 部署型別檢查抓到）
  const [path, hash = ""] = (zhPath as string).split("#");
  const tail = hash ? `#${hash}` : "";
  if (locale === "ja") {
    const ja = japanesePath(path || "/") as string | null;
    if (ja) return (ja + tail) as Route;
  }
  const en = englishPath(path || "/") as string | null;
  if (en) return (en + tail) as Route;
  return zhPath;
}

/** localeHref 實際會落在哪種語言 */
export function landingLocale(locale: Locale, zhPath: string): Locale {
  const path = zhPath.split("#")[0] || "/";
  if (locale === "ja" && hasJapanese(path)) return "ja";
  if (locale !== "zh-Hant" && hasEnglish(path)) return "en";
  return "zh-Hant";
}

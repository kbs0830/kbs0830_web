import type { Route } from "next";
import type { Locale } from "@/lib/i18n/config";
import { TOOL_EN_B } from "./tool-en-b";
import { TOOL_EN_WEATHER } from "./tool-en-weather";

// 小工具頁的英文版資料（2026-12-02，待辦「英文版全部翻譯」）：每個有英文版的工具一條，key 是「中文網址」。
// 用途：工具頁最下面的「同類小工具」（MoreTools）、JSON-LD（ToolJsonLd）、頁框文字。
// 新增一個工具的英文版＝在這裡加一條（name 是畫面上的短名，desc 是一句說明，也拿來給搜尋引擎看，寫英文使用者會打的字）。
// 工具頁全部翻完之前，MoreTools 只列「有英文版」的工具（hasEnglish）；這個表沒有的工具不會出現在英文頁。
export const TOOL_EN: Record<string, { name: string; desc: string }> = {
  "/tools/ai-crawlers": { name: "AI Crawler Check", desc: "Does a site's robots.txt block GPTBot or ClaudeBot? Paste a User-Agent to tell browsers, search engines and crawlers apart." },
  "/tools/air-travel-stats": { name: "Taiwan–Japan Air Travel Stats", desc: "Monthly Taiwanese visitors to Japan since 2003 and yearly international passengers at Taiwan's airports since 2016, and how each has recovered since the pandemic." },
  "/tools/airport-to-city": { name: "Japan Airport to City", desc: "How long from Fukuoka, Narita, Haneda, Kansai, Chubu, New Chitose or Naha airport into the city: rough times and fares for subway, train, monorail and bus, with official sources." },
  "/tools/airport-distance": { name: "Airport Distance & Arrival Time", desc: "Great-circle distance and rough flight time between two airport codes, plus local arrival time and whether you land the next day." },
  "/tools/area": { name: "Tsubo / Tatami / m² Converter", desc: "How big is a 6-tatami room? Convert tsubo, tatami (jō), square meters and square feet, with Kyoto, Edo and other mat sizes." },
  "/tools/contrast": { name: "WCAG Contrast Checker", desc: "Does your text color pass WCAG AA or AAA (4.5, 7, 3) on its background? Suggests a fix by adjusting lightness only." },
  "/tools/cron": { name: "Cron Expression Explainer", desc: "Paste */5 * * * * and get plain English plus the next 5 run times (crontab, @daily, Taipei / Tokyo / UTC time zones)." },
  "/tools/csp": { name: "CSP Header Analyzer", desc: "Paste a Content-Security-Policy to get each directive explained and risks like unsafe-inline flagged, with fix suggestions." },
// 選舉地圖（/tools/election-map）的英文條目留給翻選舉地圖的 session 補：
// "/tools/election-map": { name: "Taiwan Election Map", desc: "Party maps and turnout for Taiwan's presidential, legislative, mayoral, council and referendum elections, down to townships (Central Election Commission open data)." },
  "/tools/water-hardness": { name: "Taiwan Water Hardness Map", desc: "Is my tap water soft or hard? Total hardness by township from Taiwan Water open data, classed on the USGS scale and compared with the 300 mg/L legal limit; no data is guessed." },
  "/tools/encode": { name: "Base64, URL & JWT", desc: "Base64 (UTF-8, URL-safe) and URL encode/decode, plus JWT decoding with payload, expiry check and exp in Taipei time. Runs locally." },
  "/tools/era": { name: "Japanese Era Converter", desc: "Convert Reiwa, Heisei, Showa, Taisho and Meiji years to Gregorian and Minguo (ROC) years, with the zodiac sign." },
  "/tools/japan-entry": { name: "Japan Entry Guide", desc: "Checklist before entering Japan: Visit Japan Web, customs declaration, duty-free allowances for alcohol, tobacco, perfume and cash, and items you cannot bring, with official sources." },
  "/tools/japan-new-year": { name: "Japan New Year Holidays", desc: "What is open in Japan from 29 Dec to 3 Jan: government offices, banks, post offices, trains, stores and shrine visits, day by day, with official sources and a checked-on date." },
  "/tools/fukuoka-day-trips": { name: "Fukuoka Day Trips", desc: "How to get from Hakata and Tenjin to Dazaifu, Yanagawa, Mojiko and Itoshima: routes, rough travel times and half-day or full-day suggestions, with official links." },
  "/tools/sapporo-snow-festival": { name: "Sapporo Snow Festival 2027 × Lunar New Year", desc: "2027 Sapporo Snow Festival dates (Feb 4 to Feb 11, official site) against Taiwan's Lunar New Year holiday, whether Japan is on holiday, Hokkaido weather and what to wear from December to February, sunrise and sunset, and how to fly there from Taiwan." },
  "/tools/flight-poster": { name: "Flight Log Poster", desc: "Paste the routes you have flown and get a route-map poster to download as PNG or SVG. Nothing is uploaded." },
  "/tools/ps1-encoding": { name: "PowerShell Encoding Check", desc: "Garbled non-ASCII text in a .ps1 under Windows PowerShell 5.1? Check for a BOM and add one in a click." },
  "/tools/tailwind-v4-vars": { name: "Tailwind v4 Variable Check", desc: "Colors vanished after upgrading to Tailwind v4? Find square-bracket variable syntax and convert it to parentheses in one click." },
  "/tools/timestamp": { name: "Unix Timestamp Converter", desc: "Convert Unix timestamps (seconds or milliseconds) to dates and back, in UTC, Taipei and Tokyo time, with ISO 8601 and relative time." },
  "/tools/tunnel-config": { name: "Cloudflare Tunnel Config Check", desc: "Paste a Cloudflare Tunnel config.yml to check ingress rules, the catch-all, wildcards, duplicates and shadowed rules." },
  "/tools/vram": { name: "VRAM Calculator", desc: "Which LLM sizes fit on your GPU? Estimate VRAM from model size, quantization and context length." },
  "/tools/rent-cost": { name: "Japan Rental Move-in Cost", desc: "Estimate what to pay up front when renting in Japan: deposit (shikikin), key money (reikin), agent fee checked against the legal cap, guarantor, fire insurance, lock exchange and pro-rated rent." },
  "/tools/romaji": { name: "Japanese Name to Romaji", desc: "Convert hiragana or katakana to romaji in passport (MOFA Hepburn), standard Hepburn and Kunrei-shiki spellings, for passports, flight bookings and visa forms." },
  "/tools/sakura": { name: "Japan Cherry Blossom Dates", desc: "When do cherry blossoms bloom in Japan in 2027? First-bloom and full-bloom normal dates for 9 cities from the Japan Meteorological Agency, suggested viewing dates, and links to the official forecasts." },
  "/tools/task-xml": { name: "Task Scheduler XML Explainer", desc: "Paste a Windows Task Scheduler XML export and get triggers, actions and run-as account in plain English, with pitfalls like the 72-hour default time limit flagged." },
  ...TOOL_EN_B, // B 組（lib/tools/tool-en-b.ts）
  ...TOOL_EN_WEATHER, // 日本城市天氣（lib/tools/tool-en-weather.ts）
};

/** 工具頁頁框的英文字串（中文那份直接寫在各元件裡） */
export const toolUiEn = {
  backToTools: "All tools",
  moreTools: "More tools",
  allTools: (n: number) => `All ${n} →`,
  relatedPosts: "Related posts",
  inChinese: "(in Chinese)",
};

// 小工具總覽 /tools 沒有英文版（只有中文＋日文），英文工具頁的「All tools」跟麵包屑指向中文總覽——不要組出 /en/tools（404，2026-12-02 SEO 健檢抓到 130 頁都連到它）
export const toolPath = (locale: Locale, zhPath: string): Route => (locale === "en" && zhPath !== "/tools" ? `/en${zhPath}` : zhPath) as Route;

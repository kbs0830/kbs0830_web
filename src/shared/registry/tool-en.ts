import type { Route } from "next";
import type { Locale } from "@/shared/i18n/config";
import { TOOL_EN_B } from "./tool-en-b";
import { TOOL_EN_COMPARE } from "./tool-en-compare";
import { TOOL_EN_CUSTOMS } from "./tool-en-customs";
import { TOOL_EN_WEATHER } from "./tool-en-weather";
import { TOOL_EN_TRA } from "./tool-en-tra";

// 小工具頁的英文版資料（2026-12-02，待辦「英文版全部翻譯」）：每個有英文版的工具一條，key 是「中文網址」。
// 用途：工具頁最下面的「同類小工具」（MoreTools）、JSON-LD（ToolJsonLd）、頁框文字。
// 新增一個工具的英文版＝在這裡加一條（name 是畫面上的短名，desc 是一句說明，也拿來給搜尋引擎看，寫英文使用者會打的字）。
// 工具頁全部翻完之前，MoreTools 只列「有英文版」的工具（hasEnglish）；這個表沒有的工具不會出現在英文頁。
export const TOOL_EN: Record<string, { name: string; desc: string }> = {
  "/tools/ai-crawlers": { name: "AI Crawler Check", desc: "Does a site's robots.txt block GPTBot or ClaudeBot? Paste a User-Agent to tell browsers, search engines and crawlers apart." },
  "/tools/air-travel-stats": { name: "Taiwan–Japan Air Travel Stats", desc: "Monthly Taiwanese visitors to Japan since 2003 and yearly international passengers at Taiwan's airports since 2016, and how each has recovered since the pandemic." },
  "/tools/airport-to-city": { name: "Japan Airport to City", desc: "How long from Fukuoka, Narita, Haneda, Kansai, Chubu, New Chitose or Naha airport into the city: rough times and fares for subway, train, monorail and bus, with official sources." },
  "/tools/flight-number": { name: "Flight Number Lookup", desc: "Type a flight number such as CI110 or BR101 to see the airline, the two airports, scheduled times in Taiwan and local time, which days it flies, and today's live status at Kaohsiung and Fukuoka airports." },
  "/tools/intercity-bus": { name: "Taiwan Highway Bus Routes & Fares", desc: "Pick two of the six big cities or Taoyuan Airport to see every scheduled highway-coach route: operator, stops, departures per day, first and last bus, travel time and fares, sortable, from the government's open timetable data." },
  "/tools/airport-distance": { name: "Airport Distance & Arrival Time", desc: "Great-circle distance and rough flight time between two airport codes, plus local arrival time and whether you land the next day." },
  "/tools/area": { name: "Japan Converter: Tsubo, Tatami, Era Years", desc: "How big is a 6-tatami room? Convert tsubo, tatami (jō), square meters and square feet, with Kyoto, Edo and other mat sizes. Plus Reiwa, Heisei and Showa years to Gregorian and Minguo years, with the zodiac." },
  "/tools/csp": { name: "Self-hosting Checks", desc: "Paste a Content-Security-Policy to get each directive explained and unsafe-inline flagged; also checks a Cloudflare Tunnel config, Task Scheduler XML, .ps1 encoding (BOM) and Tailwind v4 variables." },
// 選舉地圖（/tools/election-map）的英文條目留給翻選舉地圖的 session 補：
// "/tools/election-map": { name: "Taiwan Election Map", desc: "Party maps and turnout for Taiwan's presidential, legislative, mayoral, council and referendum elections, down to townships (Central Election Commission open data)." },
  "/tools/water-hardness": { name: "Taiwan Water Hardness Map", desc: "Is my tap water soft or hard? Total hardness by township from Taiwan Water open data, classed on the USGS scale and compared with the 300 mg/L legal limit; no data is guessed." },
  "/tools/thsr": { name: "THSR: Overtaking, Crossings, Train Numbers", desc: "Where does a slow Taiwan High Speed Rail train wait for a faster one, and which trains pass it? Which oncoming trains will yours cross, and roughly when? What does a train number tell you? Worked out from the scheduled timetable, with its date." },
  "/tools/mrt": { name: "Metro: Station Codes, Platforms, Transfers", desc: "Look up Taipei Metro and Kaohsiung MRT station codes such as BL12 or R10, see island or side platforms station by station, and find where you can change lines across the same platform, with sources." },
  "/tools/japan-entry": { name: "Japan Entry Guide", desc: "Checklist before entering Japan: Visit Japan Web, customs declaration, duty-free allowances for alcohol, tobacco, perfume and cash, and items you cannot bring, with official sources." },
  "/tools/japan-new-year": { name: "Japan New Year Holidays", desc: "What is open in Japan from 29 Dec to 3 Jan: government offices, banks, post offices, trains, stores and shrine visits, day by day, with official sources and a checked-on date." },
  "/tools/fukuoka-day-trips": { name: "Fukuoka Day Trips", desc: "How to get from Hakata and Tenjin to Dazaifu, Yanagawa, Mojiko and Itoshima: routes, rough travel times and half-day or full-day suggestions, with official links." },
  "/tools/sapporo-snow-festival": { name: "Sapporo Snow Festival 2027 × Lunar New Year", desc: "2027 Sapporo Snow Festival dates (Feb 4 to Feb 11, official site) against Taiwan's Lunar New Year holiday, whether Japan is on holiday, Hokkaido weather and what to wear from December to February, sunrise and sunset, and how to fly there from Taiwan." },
  "/tools/flight-poster": { name: "Flight Log Poster", desc: "Paste the routes you have flown and get a route-map poster to download as PNG or SVG. Nothing is uploaded." },
  "/tools/timestamp": { name: "Timestamp, Base64 & Cron", desc: "Convert Unix timestamps to dates in UTC, Taipei and Tokyo time; encode and decode Base64 and URLs and read a JWT; translate a cron expression into plain English with the next run times." },
  "/tools/vram": { name: "VRAM Calculator", desc: "Which LLM sizes fit on your GPU? Estimate VRAM from model size, quantization and context length." },
  "/tools/leave-planner": { name: "Taiwan Leave Planner × Japan Crowds", desc: "How many days off can 1 to 5 leave days buy around Taiwan's 2027 public holidays (Lunar New Year, 228, Tomb Sweeping, Dragon Boat, Mid-Autumn, National Day)? Best stretches, with Japan's Golden Week, Obon and New Year crowds flagged as Go, So-so or Avoid." },
  "/tools/rent-cost": { name: "Japan Rental Move-in Cost", desc: "Estimate what to pay up front when renting in Japan: deposit (shikikin), key money (reikin), agent fee checked against the legal cap, guarantor, fire insurance, lock exchange and pro-rated rent." },
  "/tools/japan-home-cost": { name: "Japan Home Buying Cost", desc: "What it costs to buy and hold an apartment in Japan: agent fee cap, acquisition, registration and stamp tax at closing, then yearly fixed asset tax, management fee and repair reserve, with a 10-year total in yen and NT$." },
  "/tools/sakura": { name: "Japan Cherry Blossom Dates", desc: "When do cherry blossoms bloom in Japan in 2027? First-bloom and full-bloom normal dates for 13 cities from the Japan Meteorological Agency, suggested viewing dates, and links to the official forecasts." },
  // 小港機場航班動態不在 /tools/ 底下，但 2026-12-03 包 B 起是 /tools「飛機與機場」組的一項，英文總覽、同組小工具要有英文名
  "/airports/khh": { name: "Kaohsiung Airport Flights", desc: "Kaohsiung (KHH) departures and arrivals for the next hour, with delays and cancellations, today's hourly traffic, top destinations and how to get there by MRT." },
  ...TOOL_EN_COMPARE, // 日本城市比較器（shared/registry/tool-en-compare.ts）
  ...TOOL_EN_B, // B 組（shared/registry/tool-en-b.ts）
  ...TOOL_EN_CUSTOMS, // 回台灣入境免稅額（shared/registry/tool-en-customs.ts）
  ...TOOL_EN_WEATHER, // 日本城市天氣（shared/registry/tool-en-weather.ts）
  ...TOOL_EN_TRA, // 台鐵三件（shared/registry/tool-en-tra.ts）
};

/** 工具頁頁框的英文字串（中文那份直接寫在各元件裡） */
export const toolUiEn = {
  backToTools: "All tools",
  moreTools: "More tools",
  allTools: (n: number) => `All ${n} →`,
  relatedPosts: "Related posts",
  inChinese: "(in Chinese)",
};

// 英文工具頁的「All tools」、麵包屑、返回連結（2026-12-03 包 B 起有英文總覽 /en/tools，之前指向中文總覽）
export const toolPath = (locale: Locale, zhPath: string): Route => (locale === "en" ? `/en${zhPath}` : zhPath) as Route;

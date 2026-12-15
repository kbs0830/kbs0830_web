// 英文版 /en/developers 的說明文字（2026-12-01 雙語版第三階段）。
// API 端點跟 MCP 工具的清單還是原本那兩份（features/developers/lib/public-api.ts 的 API_ENDPOINTS、features/developers/lib/mcp.ts 的 TOOLS），這裡只放「同一個 key 的英文說明」：
// MCP 工具的 description 是直接回給 AI 用戶端的（tools/list），不在那邊加欄位。en/pages.test.ts 擋「少一個、多一個」。

/** API 端點（path）→ 英文說明 */
export const apiEndpointDescEn: Record<string, string> = {
  "/profile": "Profile: who I am, where I am based, focus areas, current status, links",
  "/projects": "All projects (personal projects and course projects)",
  "/projects/{slug}": "One project, including architecture and what was built",
  "/posts": "All blog posts (without the full text)",
  "/posts/{slug}": "One post, including the full text (MDX)",
  "/now": "What I am doing now",
  "/flights": "Flight log statistics (routes, airports, airlines, no dates)",
  "/radar": "Home ADS-B receiver statistics: aircraft now, aircraft today and this week, airlines, uptime (no positions; cached for 1 minute)",
  "/openapi.json": "OpenAPI 3.1 specification",
};

/** MCP 工具（name）→ 英文說明 */
export const mcpToolDescEn: Record<string, string> = {
  get_profile: "Who PINGWEI LI is: role, location, focus areas, current status, links.",
  list_projects: "List projects (personal and course projects): name, one-line summary, tech tags, status, URL. Can be filtered by tag (for example Python or Next.js) or by kind.",
  get_project: "Full write-up of one project: architecture, what was built, results.",
  list_posts: "List of technical blog posts, newest first: title, date, summary, tags. Every post is about a problem that actually happened.",
  get_post: "Full text of one post (Markdown / MDX).",
  search: "Keyword search across projects and posts (title, summary, tags, body).",
  semantic_search:
    "Search projects and posts by meaning, using the embedding model hosted on this site. Questions and synonyms work too. Returns the most relevant page titles and paths, and falls back to keyword search when the local AI is offline.",
  get_now: "What I am working on and learning right now (the /now page).",
  radar_stats: "Statistics from the ADS-B receiver at home: aircraft in range now, aircraft today and over 7 days, airlines, uptime. No positions, distances or aircraft identifiers.",
  get_flight_stats: "An aviation fan's notes: routes flown, airports, airlines, total distance (no dates).",
  get_japan_weather:
    "Weather in 20 Japanese cities: current and feels-like temperature, difference from Kaohsiung, a 4-day forecast and clothing advice. Reads only the site's cache and returns available:false when it is empty.",
  airport_distance:
    "Great-circle distance and rough flight time between two airports (IATA codes, about 3,200 airports); Taiwan-Japan routes with direct flights also include the scheduled flights.",
  jr_pass_compare:
    "Given an itinerary (segments, rides, number of days), compares single tickets, the national JR Pass and regional passes and says which is cheapest. Without arguments it lists the available segments and preset itineraries.",
  get_jpy_rate:
    "Japanese yen rates from five Taiwanese banks (cash and spot, buy and sell) and the bank with the lowest cash selling rate; pass twd to convert an amount. Reads only the site's cache and returns available:false when it is empty.",
  check_power_bank:
    "Whether a power bank can go on a plane: converts mAh and voltage (or takes Wh) and applies the Taiwan and Japan rules plus the policies of seven airlines (China Airlines, EVA, Starlux, Tigerair Taiwan, Peach, JAL, ANA).",
  get_holidays:
    "Japanese public holidays, substitute holidays and long weekends (Golden Week, Obon, New Year) for a year from 2022 to 2099, plus Taiwanese long weekends where the data is available (2027 so far).",
};

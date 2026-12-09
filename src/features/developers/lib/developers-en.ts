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
};

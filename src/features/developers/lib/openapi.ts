import { API_BASE } from "@/features/developers/lib/public-api";
import { SITE_URL, OWNER_NAME } from "@/shared/site/site";

// /api/v1/openapi.json（TODO A10，2026-11-21）。欄位要跟 features/developers/lib/public-api.ts 回傳的一致——
// openapi.test.ts 會拿真的資料比對 required 欄位，改 API 忘了改這裡會被抓到。

const str = { type: "string" } as const;
const nullableStr = { type: ["string", "null"] } as const;
const int = { type: "integer" } as const;
const strArr = { type: "array", items: str } as const;
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const ok = (schema: object, description: string) => ({
  description,
  content: { "application/json": { schema } },
});
const notFound = { description: "找不到這個 slug", content: { "application/json": { schema: { type: "object", properties: { error: str } } } } };
const slugParam = { name: "slug", in: "path", required: true, schema: str };

export const schemas = {
  Project: {
    type: "object",
    required: ["slug", "title", "titleZh", "description", "descriptionZh", "highlightZh", "tags", "status", "kind", "url", "github"],
    properties: {
      slug: str,
      title: str,
      titleZh: str,
      description: str,
      descriptionZh: str,
      highlightZh: { ...str, description: "一句話成果" },
      tags: strArr,
      status: { type: "string", enum: ["完成", "製作中", "學習記錄", "課程專題"] },
      kind: { type: "string", enum: ["personal", "course"] },
      url: { ...str, format: "uri" },
      github: nullableStr,
    },
  },
  ProjectDetail: {
    allOf: [
      ref("Project"),
      {
        type: "object",
        required: ["intro", "sections", "context", "image"],
        properties: {
          intro: nullableStr,
          sections: {
            type: "array",
            items: { type: "object", required: ["heading", "headingEn", "items"], properties: { heading: str, headingEn: nullableStr, items: strArr } },
          },
          context: nullableStr,
          image: nullableStr,
        },
      },
    ],
  },
  Post: {
    type: "object",
    required: ["slug", "title", "titleEn", "date", "description", "tags", "series", "readingMinutes", "url", "markdownUrl"],
    properties: {
      slug: str,
      title: str,
      titleEn: str,
      date: { ...str, format: "date" },
      description: str,
      tags: strArr,
      series: nullableStr,
      readingMinutes: int,
      url: { ...str, format: "uri" },
      markdownUrl: { ...str, format: "uri" },
    },
  },
  PostFull: {
    allOf: [ref("Post"), { type: "object", required: ["content"], properties: { content: { ...str, description: "文章 MDX 原文" } } }],
  },
  Profile: {
    type: "object",
    required: ["name", "role", "base", "focus", "status", "links"],
    properties: { name: str, role: str, base: str, focus: strArr, status: strArr, links: { type: "object", additionalProperties: str } },
  },
  Now: { type: "object", required: ["items", "url"], properties: { items: strArr, url: str } },
  Flights: {
    type: "object",
    required: ["flights", "airports", "countries", "km", "earthLaps", "airlines", "routes", "url"],
    properties: {
      flights: int,
      airports: int,
      countries: int,
      km: int,
      earthLaps: { type: "number" },
      airlines: { type: "array", items: { type: "object", properties: { code: str, name: str, flights: int } } },
      routes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            from: { type: "object", properties: { code: str, name: str } },
            to: { type: "object", properties: { code: str, name: str } },
            km: int,
            count: int,
            flightCodes: strArr,
          },
        },
      },
      url: str,
    },
  },
  Radar: {
    type: "object",
    required: ["configured", "url"],
    description: "自家 ADS-B 雷達的統計。沒有位置、距離、涵蓋範圍或飛機識別碼。configured 為 false 時只有 configured 跟 url。",
    properties: {
      configured: { type: "boolean", description: "這個環境有沒有雷達資料" },
      online: { type: "boolean", description: "接收器現在是否在線（單次輪詢失敗有緩衝，不會馬上變 false）" },
      aircraftNow: { ...int, description: "現在收到幾架（離線時是 0）" },
      lastAircraftAt: { type: ["string", "null"], format: "date-time", description: "最後一次收到飛機的時間（ISO 8601），沒有位置" },
      today: {
        type: "object",
        description: "今天（台灣日期）",
        required: ["unique", "flights", "peak", "airlines"],
        properties: {
          unique: { ...int, description: "今天收到的所有飛機（不重複），含私人機、軍機、直升機、呼號還沒收到的" },
          flights: { ...int, description: "其中有航空公司班號的（航班）。unique ≥ flights" },
          peak: { ...int, description: "今天最多同時幾架" },
          airlines: {
            type: "array",
            description: "今天架次最多的前 6 家航空公司",
            items: { type: "object", required: ["code", "name", "aircraft"], properties: { code: { ...str, description: "ICAO 航空公司代碼，例如 CAL" }, name: str, aircraft: int } },
          },
        },
      },
      week: {
        type: "object",
        description: "近 7 天",
        required: ["unique", "uptimePercent"],
        properties: { unique: int, uptimePercent: { type: ["number", "null"], description: "在線率（%），沒有資料是 null" } },
      },
      since: { ...str, format: "date", description: "從哪一天開始記錄" },
      url: { ...str, format: "uri", description: "網站上的雷達頁" },
    },
    example: {
      configured: true,
      online: true,
      aircraftNow: 3,
      lastAircraftAt: "2026-12-03T05:42:10.000Z",
      today: { unique: 41, flights: 38, peak: 6, airlines: [{ code: "CAL", name: "中華航空", aircraft: 9 }] },
      week: { unique: 268, uptimePercent: 99.2 },
      since: "2026-11-21",
      url: `${SITE_URL}/radar`,
    },
  },
} as const;

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: `${new URL(SITE_URL).host} public API`,
    version: "1.0.0",
    description:
      `${OWNER_NAME} 個人網站的公開唯讀 API：作品、文章、現況、飛行紀錄統計、自家雷達統計。內容跟網站頁面同一份資料，不需要金鑰，任何網域都可以讀（CORS *）。`,
    contact: { url: `${SITE_URL}/developers` },
  },
  servers: [{ url: API_BASE }],
  paths: {
    "/profile": { get: { summary: "個人簡介", operationId: "getProfile", responses: { 200: ok(ref("Profile"), "簡介") } } },
    "/projects": {
      get: {
        summary: "全部作品",
        operationId: "listProjects",
        responses: { 200: ok({ type: "object", required: ["projects"], properties: { projects: { type: "array", items: ref("Project") } } }, "作品清單") },
      },
    },
    "/projects/{slug}": {
      get: { summary: "單一作品（含詳細說明）", operationId: "getProject", parameters: [slugParam], responses: { 200: ok(ref("ProjectDetail"), "作品"), 404: notFound } },
    },
    "/posts": {
      get: {
        summary: "全部文章（不含全文）",
        operationId: "listPosts",
        responses: { 200: ok({ type: "object", required: ["posts"], properties: { posts: { type: "array", items: ref("Post") } } }, "文章清單") },
      },
    },
    "/posts/{slug}": {
      get: { summary: "單篇文章（含全文）", operationId: "getPost", parameters: [slugParam], responses: { 200: ok(ref("PostFull"), "文章"), 404: notFound } },
    },
    "/now": { get: { summary: "現在在做什麼", operationId: "getNow", responses: { 200: ok(ref("Now"), "現況") } } },
    "/flights": { get: { summary: "飛行紀錄統計（沒有日期）", operationId: "getFlights", responses: { 200: ok(ref("Flights"), "統計") } } },
    "/radar": {
      get: {
        summary: "自家 ADS-B 雷達統計（沒有位置，快取 1 分鐘）",
        operationId: "getRadar",
        responses: { 200: ok(ref("Radar"), "統計") },
      },
    },
  },
  components: { schemas },
} as const;

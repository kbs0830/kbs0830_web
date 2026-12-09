import type { Report } from "@/features/stats/lib/reports";
import type { GscCache } from "@/features/stats/lib/search-console";
import type { SearchIndex } from "@/features/stats/lib/search-index";
import type { FeedbackSummary } from "@/features/stats/lib/feedback";

// 訪客參觀的「報表」範例資料（訪客參觀要跟著後台更新，2026-11-29）。全部是編的，只示範有哪些欄位、長怎樣：
// 不放真的訪客數、搜尋字詞、404 路徑、雷達的機型航空公司比例（真的後台才有）、也不放雷達位置。
// 畫面是 features/admin/components/ReportsView.tsx 的 ReportsBody，真的後台跟這裡用同一份畫面；後台報表多了新欄位，TypeScript 會在這裡報錯提醒補範例。

const days = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"];
const views = [38, 52, 44, 61, 47, 29, 33];

export const demoReport: Report = {
  range: {
    period: "week",
    from: "2026-11-16",
    to: "2026-11-22",
    end: "2026-11-22",
    partial: false,
    today: false,
    prevFrom: "2026-11-09",
    prevEnd: "2026-11-15",
    prevAnchor: "2026-11-15",
    nextAnchor: null,
    label: "11/16（一）– 11/22（日）",
    days,
    allDays: days,
  },
  generatedAt: "2026-11-23T09:00:00+08:00",
  visitors: {
    cur: { views: 304, sessions: 141, newVisitors: 68 },
    prev: { views: 262, sessions: 118, newVisitors: 51 },
    byDay: days.map((date, i) => ({ date, views: views[i], sessions: Math.round(views[i] * 0.46), newVisitors: Math.round(views[i] * 0.22) })),
    hours: null,
  },
  detailSince: "2026-11-16",
  pages: [["/", 120], ["/blog", 41], ["/blog/example-post", 33], ["/tools/jpy", 28], ["/radar", 24], ["/projects/example", 19]],
  referrers: [["google.com", 22], ["github.com", 14], ["x.com", 5]],
  refKinds: [["搜尋引擎", 26], ["社群", 11], ["其他網站", 8]],
  direct: 96,
  devices: [["桌機", 82], ["手機", 55], ["平板", 4]],
  browsers: [["Chrome", 96], ["Safari", 28], ["Edge", 11], ["Firefox", 6]],
  os: [["Windows", 64], ["Android", 31], ["iOS", 24], ["macOS", 17], ["Linux", 5]],
  countries: [["TW", 187], ["JP", 52], ["US", 31], ["HK", 12], ["SG", 7]],
  cloudflare: {
    cur: { uniques: 612, pageViews: 1480, requests: 9800, cached: 4200, cachedOf: 9800, days: 7 },
    prev: { uniques: 560, pageViews: 1310, requests: 8700 },
    byDay: days.map((date, i) => ({ date, uniques: 70 + i * 8, pageViews: 190 + i * 12, requests: 1300 + i * 90 })),
  },
  raw: { cur: { total: 5600, browser: 1800, ai: 900, search: 700, bot: 2200 }, prev: { total: 5100 }, names: [["（範例）搜尋引擎爬蟲 A", 410], ["（範例）AI 爬蟲 B", 330], ["（範例）AI 爬蟲 C", 210]], since: "2026-11-16" },
  notFound: { total: 38, scanners: 1250, paths: [["/example-old-page", 12], ["/feed", 7], ["/example/typo", 4]] },
  uptime: { pct: 99.95, checks: 2016, down: 1, maint: 0, byDay: days.map((date) => ({ date, pct: 100 })) },
  deploys: {
    ok: 21,
    failed: 0,
    rollback: 1,
    avgSeconds: 34,
    list: [
      { start: "2026-11-19T22:10:00+08:00", seconds: 46, result: "rollback" },
      { start: "2026-11-20T10:02:00+08:00", seconds: 33, result: "ok" },
    ],
  },
  restarts: [{ time: "2026-11-18T03:12:00+08:00", kind: "tunnel", auto: true }],
  boots: [],
  jitter: { tunnelOnce: 2, localFail: 0 },
  radar: { unique: 640, peak: 14, onlinePct: 99.1, airlines: [["（範例）航空公司 A", 120], ["（範例）航空公司 B", 96], ["（範例）航空公司 C", 61]], types: [["A321", 140], ["B738", 118], ["A320", 74]], days: 7 },
  delays: { days: 7, flights: 310, onTimePct: 82, cancelled: 3, worst: [{ code: "XX123", dir: "dep", place: "範例城市", n: 6, avgDelay: 28, lateCount: 4 }] },
  hero: [["WebGPU", 31], ["WebGL", 74], ["精簡版", 12]],
  go: [["example-link", 9], ["another-link", 3]],
  siteSearch: { top: [["example search", 5, 1], ["another word", 2, 2]], misses: [["another word", 2]], clicks: [["example search → /tools/example", 3]], total: 7 },
  vitals: [{ metric: "LCP", p75: 1650, n: 140 }, { metric: "INP", p75: 64, n: 140 }, { metric: "CLS", p75: 0, n: 140 }, { metric: "FCP", p75: 1100, n: 140 }, { metric: "TTFB", p75: 600, n: 140 }],
  vitalsMobile: [{ metric: "LCP", p75: 2300, n: 14 }, { metric: "INP", p75: 72, n: 14 }, { metric: "CLS", p75: 0, n: 14 }],
  vitalsTargets: [
    { metric: "CLS", total: 42, rows: [{ target: "html>body>main>section>div.grid>img", n: 6, poor: 2, p75: 0.08, pages: ["/blog"] }] },
    { metric: "INP", total: 30, rows: [{ target: "button.theme-toggle", n: 9, poor: 0, p75: 48, pages: ["/", "/blog"] }] },
    { metric: "LCP", total: 140, rows: [{ target: "html>body>main>section>h1", n: 88, poor: 3, p75: 1650, pages: ["/"] }] },
  ],
  vitalsNav: {
    soft: {
      desktop: [
        { metric: "LCP", p75: 380, n: 21, good: 21, pages: ["/blog/slug", "/radar", "/projects/slug"] },
        { metric: "INP", p75: 56, n: 9, good: 9, pages: ["/radar", "/tools"] },
      ],
      mobile: null,
    },
    bfcache: { desktop: [{ metric: "LCP", p75: 24, n: 6, good: 6, pages: ["/radar", "/blog"] }], mobile: null },
  },
  disk: [{ drive: "C:", freeGb: 180, pct: 38 }, { drive: "D:", freeGb: 640, pct: 70 }],
  changes: [
    { sha: "0000001", date: "2026-11-18", scope: "網站", text: "（範例）新增一個小工具" },
    { sha: "0000002", date: "2026-11-20", scope: "維運", text: "（範例）部署速度改善" },
  ],
  posts: [{ slug: "example-post", title: "（範例）一篇這週發布的文章", date: "2026-11-19" }],
};

export const demoGsc: GscCache = {
  fetchedAt: "2026-11-23T05:00:00+08:00",
  site: "sc-domain:example.com",
  analytics: {
    range: "2026-10-26 – 2026-11-22",
    days: 28,
    cur: { clicks: 14, impressions: 380, ctr: 0.037, position: 14.2 },
    prev: { clicks: 9, impressions: 260, ctr: 0.035, position: 16.8 },
    queries: [{ key: "（範例）搜尋字詞一", clicks: 3, impressions: 90 }, { key: "（範例）搜尋字詞二", clicks: 1, impressions: 44 }, { key: "（範例）搜尋字詞三", clicks: 0, impressions: 31 }],
    pages: [{ key: "/blog/example-post", clicks: 4, impressions: 120 }, { key: "/tools/jpy", clicks: 2, impressions: 76 }],
  },
};

export const demoGscIndex: SearchIndex = {
  fetchedAt: "2026-11-22T04:00:00+08:00",
  site: "sc-domain:example.com",
  index: {
    total: 48,
    indexed: 39,
    states: { 已收錄: 39, "已找到 - 尚未建立索引": 6, "已檢索 - 尚未建立索引": 3 },
    notIndexed: ["/tools/example-a", "/blog/example-b"],
    pages: [
      { path: "/", indexed: true, state: "已收錄" },
      { path: "/tools/example-a", indexed: false, state: "已找到 - 尚未建立索引" },
      { path: "/blog/example-b", indexed: false, state: "已檢索 - 尚未建立索引" },
    ],
  },
  newlyIndexed: ["/blog/example-post"],
};

export const demoFeedback: FeedbackSummary[] = [
  { slug: "example-post", yes: 9, no: 2, helpfulPct: 82, topReason: "outdated" },
  { slug: "another-post", yes: 2, no: 1, helpfulPct: 67, topReason: null },
];

export const demoPostTitles = new Map([
  ["example-post", "（範例）一篇這週發布的文章"],
  ["another-post", "（範例）另一篇文章"],
]);

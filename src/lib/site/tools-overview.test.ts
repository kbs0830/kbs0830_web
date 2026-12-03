import { describe, expect, it } from "vitest";
import { MANUAL_ORDER, MIN_TOTAL_VIEWS, OVERVIEW_GROUPS, POPULAR_COUNT, rankOverview } from "@/lib/site/tools-overview";
import { TOOL_PAGES } from "@/lib/site/site-map";
import { countToolViews, toolOf } from "@/lib/stats/tool-views";


const hrefs = TOOL_PAGES.map((p) => p.href);

describe("tools-overview 分組", () => {
  it("TOOL_PAGES 每個工具都剛好在一組裡（新增工具忘了分組會擋）", () => {
    const listed = OVERVIEW_GROUPS.flatMap((g) => g.tools.map((t) => t.href));
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.toSorted()).toEqual(hrefs.toSorted());
  });

  it("一句話不空、手機一行放得下；手動順序的網址都存在", () => {
    // 390px：390 − 左右留白 48 − 星號 48 ≈ 294px，13px 字約 22 個全形字；半形英數約半個字寬
    const width = (s: string) => [...s].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 0.55 : 1), 0);
    for (const g of OVERVIEW_GROUPS) for (const t of g.tools) {
      expect(t.line.trim().length).toBeGreaterThan(5);
      expect(width(t.line), t.href).toBeLessThanOrEqual(22);
    }
    for (const h of MANUAL_ORDER) expect(hrefs).toContain(h);
  });
});

describe("rankOverview", () => {
  it("沒資料（或太少）照手動順序：常用＝MANUAL_ORDER 前幾個，組照原本順序", () => {
    for (const views of [{}, { "/tools/vram": MIN_TOTAL_VIEWS - 1 }] as Record<string, number>[]) {
      const r = rankOverview(views);
      expect(r.source).toBe("manual");
      expect(r.popular.map((t) => t.href)).toEqual(MANUAL_ORDER.slice(0, POPULAR_COUNT));
      expect(r.groups.map((g) => g.id)).toEqual(OVERVIEW_GROUPS.map((g) => g.id));
    }
  });

  it("有資料：瀏覽多的排前面（常用、組內、組與組），同票照手動順序", () => {
    const r = rankOverview({ "/tools/vram": 30, "/tools/timestamp": 10, "/tools/air-tools": 10, "/tools/jpy": 1 });
    expect(r.source).toBe("stats");
    // air-tools、timestamp 同票 10：air-tools 在 MANUAL_ORDER 裡，先
    expect(r.popular.map((t) => t.href).slice(0, 4)).toEqual(["/tools/vram", "/tools/air-tools", "/tools/timestamp", "/tools/jpy"]);
    expect(r.popular).toHaveLength(POPULAR_COUNT);
    expect(r.groups[0].id).toBe("dev"); // 40
    expect(r.groups[0].tools.map((t) => t.href).slice(0, 2)).toEqual(["/tools/vram", "/tools/timestamp"]);
    expect(r.groups[1].id).toBe("flight"); // 10
    // 每組工具數不變，總數＝TOOL_PAGES
    expect(r.groups.flatMap((g) => g.tools)).toHaveLength(TOOL_PAGES.length);
  });
});

describe("tool-views", () => {
  it("子頁算主工具、併掉的舊網址算新的、不是工具頁不算", () => {
    expect(toolOf("/tools/airport-distance/tpe-fuk", hrefs)).toBe("/tools/air-tools"); // 成員頁（2026-12-03）的瀏覽數算進總覽
    expect(toolOf("/tools/direct-flights-japan/khh", hrefs)).toBe("/tools/air-tools");
    expect(toolOf("/tools/sakura", hrefs)).toBe("/tools/japan-guide");
    expect(toolOf("/tools/election-map", hrefs)).toBe("/tools/open-data");
    expect(toolOf("/tools/fukuoka-weather/7", hrefs)).toBe("/tools/japan-weather"); // 城市頁網址還在，瀏覽數算進總覽
    expect(toolOf("/tools/sendai-weather", hrefs)).toBe("/tools/japan-weather");
    expect(toolOf("/tools/user-agent", hrefs)).toBe("/tools/ai-crawlers");
    expect(toolOf("/tools/kanji-n5", hrefs)).toBe("/tools/kanji-jp");
    expect(toolOf("/airports/khh", hrefs)).toBe("/tools/air-tools"); // 不在 /tools/ 底下的成員
    expect(toolOf("/airports", hrefs)).toBeNull();
    expect(toolOf("/tools", hrefs)).toBeNull();
    expect(toolOf("/blog/x", hrefs)).toBeNull();
    expect(toolOf("/tools/nope", hrefs)).toBeNull();
  });

  it("只算最近 30 天（台灣日期），缺的日子算 0", () => {
    const now = new Date("2026-12-01T03:00:00Z"); // 台灣 12/01 11:00
    const daily = {
      "2026-12-01": { pages: { "/tools/jpy": 3, "/tools/airport-distance/khh-nrt": 2, "/": 50 } },
      "2026-11-02": { pages: { "/tools/jpy": 5 } }, // 第 30 天（含今天）：算
      "2026-11-01": { pages: { "/tools/jpy": 100 } }, // 第 31 天：不算
    };
    expect(countToolViews(daily, hrefs, now)).toEqual({ "/tools/jpy": 8, "/tools/air-tools": 2 });
    expect(countToolViews({}, hrefs, now)).toEqual({});
  });
});

describe("日本天氣穿搭合成一個入口（2026-12-02）", () => {
  it("清單（TOOL_PAGES、/tools 分組）只有總覽一項，9 個城市頁另放 WEATHER_CITY_PAGES、Ctrl+K 找得到", async () => {
    const { ALL_TOOL_PAGES, PAGE_ITEMS, WEATHER_CITY_PAGES, matchItems } = await import("@/lib/site/site-map");
    const { JP_WEATHER_CITIES } = await import("@/lib/travel/weather-cities");
    expect(hrefs.filter((h) => h.endsWith("-weather") && h !== "/tools/ski-weather" && h !== "/tools/japan-weather")).toEqual([]);
    expect(hrefs).toContain("/tools/japan-weather");
    expect(OVERVIEW_GROUPS.flatMap((g) => g.tools.map((t) => t.href)).filter((h) => h.includes("weather")).toSorted()).toEqual(["/tools/japan-weather", "/tools/ski-weather"]);
    expect(WEATHER_CITY_PAGES.map((p) => p.href)).toEqual(JP_WEATHER_CITIES.map((c) => `/tools/${c.slug}`));
    for (const c of JP_WEATHER_CITIES) {
      expect(ALL_TOOL_PAGES.some((p) => p.href === `/tools/${c.slug}`), c.slug).toBe(true);
      expect(matchItems(PAGE_ITEMS, c.zh).some((i) => i.href === `/tools/${c.slug}`), `Ctrl+K 搜「${c.zh}」`).toBe(true);
      expect(matchItems(PAGE_ITEMS, c.en).some((i) => i.href === `/tools/${c.slug}`), `Ctrl+K 搜「${c.en}」`).toBe(true);
    }
  });
});

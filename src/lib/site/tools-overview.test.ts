import { describe, expect, it, vi } from "vitest";
import { MANUAL_ORDER, MIN_TOTAL_VIEWS, OVERVIEW_GROUPS, POPULAR_COUNT, rankOverview } from "@/lib/site/tools-overview";
import { TOOL_PAGES } from "@/lib/site/site-map";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));
const { countToolViews, toolOf } = await import("@/lib/stats/tool-views");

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
    const r = rankOverview({ "/tools/vram": 30, "/tools/cron": 10, "/tools/metar": 10, "/tools/jpy": 1 });
    expect(r.source).toBe("stats");
    // metar、cron 同票 10：metar 在 MANUAL_ORDER 裡，先
    expect(r.popular.map((t) => t.href).slice(0, 4)).toEqual(["/tools/vram", "/tools/metar", "/tools/cron", "/tools/jpy"]);
    expect(r.popular).toHaveLength(POPULAR_COUNT);
    expect(r.groups[0].id).toBe("dev"); // 40
    expect(r.groups[0].tools.map((t) => t.href).slice(0, 2)).toEqual(["/tools/vram", "/tools/cron"]);
    expect(r.groups[1].id).toBe("flight"); // 10
    // 每組工具數不變，總數＝TOOL_PAGES
    expect(r.groups.flatMap((g) => g.tools)).toHaveLength(TOOL_PAGES.length);
  });
});

describe("tool-views", () => {
  it("子頁算主工具、併掉的舊網址算新的、不是工具頁不算", () => {
    expect(toolOf("/tools/airport-distance/tpe-fuk", hrefs)).toBe("/tools/airport-distance");
    expect(toolOf("/tools/fukuoka-weather/7", hrefs)).toBe("/tools/fukuoka-weather");
    expect(toolOf("/tools/user-agent", hrefs)).toBe("/tools/ai-crawlers");
    expect(toolOf("/tools/kanji-n5", hrefs)).toBe("/tools/kanji-jp");
    expect(toolOf("/airports/khh", hrefs)).toBe("/airports/khh"); // 不在 /tools/ 底下的工具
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
    expect(countToolViews(daily, hrefs, now)).toEqual({ "/tools/jpy": 8, "/tools/airport-distance": 2 });
    expect(countToolViews({}, hrefs, now)).toEqual({});
  });
});

import { describe, expect, it } from "vitest";
import { MANUAL_ORDER, MIN_TOTAL_VIEWS, NEW_DAYS, NEW_MAX, NEW_PRIORITY, POPULAR_COUNT, TOOL_LINES, SEASONAL_TOOLS, isNewTool, newTools, rankOverview, splitSeasonal } from "@/features/tool-catalog/lib/tools-overview";
import { PAGE_ITEMS, SITE_GROUPS, matchItems } from "@/shared/registry/site-map";
import { ALL_TOOL_PAGES, TOOL_GROUPS, TOOL_PAGES, TOPIC_PAGES, WEATHER_CITY_PAGES } from "@/shared/registry/tool-registry";
import { countToolViews, toolOf } from "@/features/tool-catalog/lib/tool-views";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { hasEnglish } from "@/shared/i18n/config";

const hrefs = TOOL_PAGES.map((p) => p.href);
const TODAY = "2026-12-03";
const HAN = /[぀-ヿ㐀-鿿]/;

// 2026-12-03 全站 UI/UX 健檢包 B：一套分類（TOOL_GROUPS 6 組）取代選單的 TOOL_KINDS 4 類與 /tools 的 OVERVIEW_GROUPS 7 組
describe("一套分類（TOOL_GROUPS）", () => {
  it("6 組、id 不重複、中英日組名都有，英文組名沒有漢字", () => {
    expect(TOOL_GROUPS.map((g) => g.id)).toEqual(["jp-money", "jp-trip", "air", "transport", "data", "dev"]);
    for (const g of TOOL_GROUPS) {
      expect(g.zh && g.en && g.ja && g.note && g.noteEn, g.id).toBeTruthy();
      expect(g.en + g.noteEn, g.id).not.toMatch(HAN);
    }
  });

  it("每個工具剛好一組、每組至少 4 個；網址不重複；三個主題頁不在工具清單裡", () => {
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const g of TOOL_GROUPS) expect(TOOL_PAGES.filter((t) => t.group === g.id).length, g.id).toBeGreaterThanOrEqual(4);
    for (const t of TOPIC_PAGES) expect(hrefs, t.href).not.toContain(t.href);
    // 健檢報告點名「同一個工具兩邊分類不同」的例子：台鐵在台灣交通、顯存在架站・寫程式
    expect(TOOL_PAGES.find((t) => t.href === "/tools/tra")?.group).toBe("transport");
    expect(TOOL_PAGES.find((t) => t.href === "/tools/vram")?.group).toBe("dev");
    // 拆回來的入口成員直接在組裡
    for (const [h, g] of [["/tools/sakura", "jp-trip"], ["/tools/metar", "air"], ["/airports/khh", "air"], ["/tools/election-map", "data"]] as const)
      expect(TOOL_PAGES.find((t) => t.href === h)?.group, h).toBe(g);
  });

  it("每個工具都有一句話（手機一行放得下）、上線日格式對、英文那句沒有漢字", () => {
    // 390px：390 − 左右留白 48 − 星號 48 ≈ 294px，13px 字約 22 個全形字；半形英數約半個字寬
    const width = (s: string) => [...s].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 0.55 : 1), 0);
    expect(Object.keys(TOOL_LINES).toSorted()).toEqual([...hrefs].toSorted());
    for (const t of TOOL_PAGES) {
      const l = TOOL_LINES[t.href];
      expect(l.zh.trim().length).toBeGreaterThan(5);
      expect(width(l.zh), t.href).toBeLessThanOrEqual(22);
      expect(l.en, t.href).not.toMatch(HAN);
      expect(l.en.length, t.href).toBeLessThanOrEqual(48);
      expect(TOOL_DETAILS[t.href].added, t.href).toMatch(/^2026-\d\d-\d\d$/);
    }
    for (const h of MANUAL_ORDER) expect(hrefs).toContain(h);
  });

  it("有英文頁的工具都有英文名（/en/tools 才列得出來）；選單「旅」欄改名旅行紀錄", () => {
    for (const t of TOOL_PAGES) if (hasEnglish(t.href)) expect(TOOL_EN[t.href]?.name, t.href).toBeTruthy();
    expect(hasEnglish("/tools")).toBe(true);
    expect(SITE_GROUPS.map((g) => g.label)).toContain("旅行紀錄 · Travel log");
  });
});

describe("「新」只給 NEW_DAYS 天內上線的", () => {
  it("邊界：當天算、NEW_DAYS 天後不算、未來日期不算", () => {
    expect(isNewTool("2026-12-03", TODAY)).toBe(true);
    const day = (n: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
    expect(isNewTool(day(NEW_DAYS - 1), TODAY)).toBe(true);
    expect(isNewTool(day(NEW_DAYS), TODAY)).toBe(false);
    expect(isNewTool("2026-12-10", TODAY)).toBe(false);
    expect(isNewTool(undefined, TODAY)).toBe(false);
  });

  it("同時最多 NEW_MAX（6）個：取上線日最近的，同一天照 NEW_PRIORITY", () => {
    expect(NEW_DAYS).toBe(7);
    expect(NEW_MAX).toBe(6);
    for (const h of NEW_PRIORITY) expect(hrefs, h).toContain(h);
    // 2026-12-03：7 天內上線的有 23 個，只掛 12/02 那批裡重要度最高的 6 個
    expect(TOOL_PAGES.filter((t) => isNewTool(TOOL_DETAILS[t.href].added, TODAY)).length).toBeGreaterThan(NEW_MAX);
    expect([...newTools(TODAY)]).toEqual(["/tools/japan-new-year", "/tools/ski-weather", "/tools/japan-entry", "/tools/sapporo-snow-festival", "/tools/tra", "/tools/thsr"]);
    const r = rankOverview({}, TODAY);
    expect(r.ranked.filter((t) => t.isNew)).toHaveLength(NEW_MAX);
    // 12/09 起 12/02 那批滿 7 天、一個都不掛，只剩之後上線的（期望值從 TOOL_DETAILS 的 added 算：新增工具不用回來改這支，2026-12-07 登記檔整併）
    const later = TOOL_PAGES.filter((t) => TOOL_DETAILS[t.href].added > "2026-12-02" && isNewTool(TOOL_DETAILS[t.href].added, "2026-12-09")).map((t) => t.href as string);
    const on1209 = [...newTools("2026-12-09")];
    expect(on1209.length).toBe(Math.min(later.length, NEW_MAX));
    for (const h of on1209) expect(later, h).toContain(h);
    // 最後一個工具上線滿 NEW_DAYS 天後一個都不掛（不會為了湊滿 6 個去標舊的）
    const last = Object.values(TOOL_DETAILS).map((d) => d.added).toSorted().at(-1)!;
    const expired = new Date(Date.parse(`${last}T00:00:00Z`) + NEW_DAYS * 864e5).toISOString().slice(0, 10);
    expect(newTools(expired).size).toBe(0);
  });

  it("一個月後沒有新工具就一個都不標", () => {
    expect(rankOverview({}, "2027-01-10").ranked.filter((t) => t.isNew)).toEqual([]);
  });
});

describe("rankOverview", () => {
  it("沒資料（或太少）照手動順序：最常用＝MANUAL_ORDER 前 3 個，組照 TOOL_GROUPS 順序", () => {
    for (const views of [{}, { "/tools/vram": MIN_TOTAL_VIEWS - 1 }] as Record<string, number>[]) {
      const r = rankOverview(views, TODAY);
      expect(r.source).toBe("manual");
      expect(POPULAR_COUNT).toBe(3);
      expect(r.popular.map((t) => t.href)).toEqual(MANUAL_ORDER.slice(0, POPULAR_COUNT));
      expect(r.groups.map((g) => g.id)).toEqual(TOOL_GROUPS.map((g) => g.id));
      // 組內照 TOOL_PAGES 寫的順序
      for (const g of r.groups) expect(g.tools.map((t) => t.href)).toEqual(TOOL_PAGES.filter((t) => t.group === g.id).map((t) => t.href));
    }
  });

  it("有資料：最常用、組內照瀏覽數，同票照手動順序；組的順序不跟著跳", () => {
    const r = rankOverview({ "/tools/vram": 30, "/tools/timestamp": 10, "/tools/metar": 10, "/tools/jpy": 1 }, TODAY);
    expect(r.source).toBe("stats");
    // metar、timestamp 同票 10：都不在 MANUAL_ORDER，照 TOOL_PAGES 的順序（metar 在前）
    expect(r.popular.map((t) => t.href)).toEqual(["/tools/vram", "/tools/metar", "/tools/timestamp"]);
    expect(r.groups.map((g) => g.id)).toEqual(TOOL_GROUPS.map((g) => g.id));
    expect(r.groups.find((g) => g.id === "dev")?.tools.map((t) => t.href).slice(0, 2)).toEqual(["/tools/vram", "/tools/timestamp"]);
    expect(r.groups.find((g) => g.id === "air")?.tools[0].href).toBe("/tools/metar");
    expect(r.groups.flatMap((g) => g.tools)).toHaveLength(TOOL_PAGES.length);
  });
});

describe("tool-views", () => {
  it("子頁算主工具、併掉的舊網址算新的、成員頁算自己、不是工具頁不算", () => {
    expect(toolOf("/tools/airport-distance/tpe-fuk", hrefs)).toBe("/tools/airport-distance");
    expect(toolOf("/tools/sakura", hrefs)).toBe("/tools/sakura"); // 2026-12-03 包 B：不再併進總覽
    expect(toolOf("/tools/election-map", hrefs)).toBe("/tools/election-map");
    expect(toolOf("/airports/khh", hrefs)).toBe("/airports/khh");
    expect(toolOf("/tools/fukuoka-weather/7", hrefs)).toBe("/tools/japan-weather"); // 城市頁網址還在，瀏覽數算進總覽
    expect(toolOf("/tools/sendai-weather", hrefs)).toBe("/tools/japan-weather");
    expect(toolOf("/tools/user-agent", hrefs)).toBe("/tools/ai-crawlers");
    expect(toolOf("/tools/kanji-n5", hrefs)).toBe("/tools/kanji-jp");
    expect(toolOf("/tools/air-tools", hrefs)).toBeNull(); // 主題頁不是一個工具
    expect(toolOf("/tools/direct-flights-japan/khh", hrefs)).toBeNull();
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

describe("日本天氣穿搭合成一個入口（2026-12-02）", () => {
  it("清單（TOOL_PAGES）只有總覽一項，9 個城市頁另放 WEATHER_CITY_PAGES、Ctrl+K 找得到", async () => {
    const { JP_WEATHER_CITIES } = await import("@/shared/registry/weather-cities");
    expect(hrefs.filter((h) => h.endsWith("-weather")).toSorted()).toEqual(["/tools/japan-weather", "/tools/ski-weather"]);
    expect(WEATHER_CITY_PAGES.map((p) => p.href)).toEqual(JP_WEATHER_CITIES.map((c) => `/tools/${c.slug}`));
    for (const c of JP_WEATHER_CITIES) {
      expect(ALL_TOOL_PAGES.some((p) => p.href === `/tools/${c.slug}`), c.slug).toBe(true);
      expect(matchItems(PAGE_ITEMS, c.zh).some((i) => i.href === `/tools/${c.slug}`), `Ctrl+K 搜「${c.zh}」`).toBe(true);
      expect(matchItems(PAGE_ITEMS, c.en).some((i) => i.href === `/tools/${c.slug}`), `Ctrl+K 搜「${c.en}」`).toBe(true);
    }
  });
});

describe("splitSeasonal（U11：季節頁在 /tools 另成一組）", () => {
  const groups = rankOverview({}, TODAY).groups;
  it("季節頁從 jp-trip 拆出、放在它後面；其他組、總數不變", () => {
    const out = splitSeasonal(groups);
    expect(out.map((g) => g.id)).toEqual(groups.flatMap((g) => (g.id === "jp-trip" ? ["jp-trip", "jp-season"] : [g.id])));
    expect(out.find((g) => g.id === "jp-season")!.tools.map((t) => t.href).toSorted()).toEqual([...SEASONAL_TOOLS].toSorted());
    for (const t of SEASONAL_TOOLS) expect(out.find((g) => g.id === "jp-trip")!.tools.map((x) => x.href)).not.toContain(t);
    expect(out.flatMap((g) => g.tools)).toHaveLength(groups.flatMap((g) => g.tools).length);
  });
  it("季節頁都真的在 jp-trip 組裡（改了名單這裡會紅）", () => {
    const trip = groups.find((g) => g.id === "jp-trip")!.tools.map((t) => t.href);
    for (const t of SEASONAL_TOOLS) expect(trip, t).toContain(t);
  });
});

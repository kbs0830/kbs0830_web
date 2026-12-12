import { describe, expect, it } from "vitest";
import { foldCards, inSeason, parentOf, MANUAL_ORDER, MIN_TOTAL_VIEWS, NEW_DAYS, NEW_MAX, NEW_PRIORITY, POPULAR_COUNT, TOOL_LINES, isNewTool, newTools, rankOverview } from "@/features/tool-catalog/lib/tools-overview";
import { buildOverview, hasPage, toolCardCount } from "@/features/tool-catalog/lib/tool-cards";
import { listedTools, toolCount } from "@/shared/registry/tool-list";
import { PAGE_ITEMS, SITE_GROUPS, matchItems } from "@/shared/registry/site-map";
import { ALL_TOOL_PAGES, EN_ONLY_TOOL_PAGES, TOOL_CHILD_PAGES, TOOL_GROUPS, TOOL_PAGES, WEATHER_CITY_PAGES, toolParent } from "@/shared/registry/tool-registry";
import { countToolViews, toolOf } from "@/features/tool-catalog/lib/tool-views";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { hasEnglish } from "@/shared/i18n/config";

const hrefs = TOOL_PAGES.map((p) => p.href);
const TODAY = "2026-12-03";
const HAN = /[぀-ヿ㐀-鿿]/;

// 2026-12-03 全站 UI/UX 健檢包 B：一套分類（TOOL_GROUPS）取代選單的 TOOL_KINDS 4 類與 /tools 的 OVERVIEW_GROUPS 7 組；
// 2026-12-13 改成依旅程階段的 7 組（出發前 ×2 → 飛機 → 在日本 → 台灣 ×2 → 架站），id 沿用（#g-jp-trip、#g-air、#g-data 是 308 轉址的錨點）
describe("一套分類（TOOL_GROUPS）", () => {
  it("7 組照旅程順序、id 不重複、中英日組名都有，英文組名沒有漢字", () => {
    expect(TOOL_GROUPS.map((g) => g.id)).toEqual(["jp-trip", "jp-money", "air", "jp-life", "transport", "data", "dev"]);
    for (const g of TOOL_GROUPS) {
      expect(g.zh && g.en && g.ja && g.note && g.noteEn, g.id).toBeTruthy();
      expect(g.en + g.noteEn, g.id).not.toMatch(HAN);
    }
  });

  it("每個工具剛好一組、每組至少 4 個；網址不重複；已拆掉的主題頁不在工具清單裡", () => {
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const g of TOOL_GROUPS) expect(TOOL_PAGES.filter((t) => t.group === g.id).length, g.id).toBeGreaterThanOrEqual(4);
    for (const h of ["/tools/air-tools", "/tools/japan-guide", "/tools/open-data", "/tools/power-cost", "/tools/fukuoka-day-trips"]) expect(hrefs, h).not.toContain(h);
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
    // 2026-12-10～12-12 japan-entry 是行李規定的小連結、名額讓給下一個；12/13 升格回一張卡，照 NEW_PRIORITY 排回第 3
    expect([...newTools(TODAY)]).toEqual(["/tools/japan-new-year", "/tools/ski-weather", "/tools/japan-entry", "/tools/sapporo-snow-festival", "/tools/tra", "/tools/thsr"]);
    const r = rankOverview({}, TODAY);
    expect(r.ranked.filter((t) => t.isNew)).toHaveLength(NEW_MAX);
    // 12/09 起 12/02 那批滿 7 天、一個都不掛，只剩之後上線的（期望值從 TOOL_DETAILS 的 added 算：新增工具不用回來改這支，2026-12-07 登記檔整併）
    const later = TOOL_PAGES.filter((t) => !toolParent(t.href) && TOOL_DETAILS[t.href].added > "2026-12-02" && isNewTool(TOOL_DETAILS[t.href].added, "2026-12-09")).map((t) => t.href as string);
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
    expect(toolOf("/tools/power-cost", hrefs)).toBe("/tools/vram"); // 2026-12-10 併進顯存計算機
    expect(toolOf("/tools/fukuoka-day-trips", hrefs)).toBe("/tools/japan-intercity");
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

// 2026-12-13 使用者：「全部都升格，但是 tools 的排列方法稍微改變一下～」（排列選「依旅程階段分組」）
describe("依旅程階段分組＋子連結升格（2026-12-13）", () => {
  const PROMOTED = ["/tools/jr-pass", "/tools/japan-entry", "/tools/power-bank", "/tools/koyo", "/tools/taiwan-customs"];
  const groupOf = (h: string) => TOOL_PAGES.find((t) => t.href === h)?.group;

  it("5 個原本的小連結各自一張卡，放在最合理的組、跟原本的主卡相鄰", () => {
    expect(Object.keys(TOOL_CHILD_PAGES)).toEqual([]);
    const cards = foldCards(rankOverview({}, TODAY).groups).flatMap((g) => g.tools);
    for (const h of PROMOTED) expect(cards.find((c) => c.href === h), h).toBeDefined();
    expect(groupOf("/tools/jr-pass")).toBe(groupOf("/tools/japan-intercity")); // 在日本的移動：先看多久多少錢、再算 Pass
    expect(groupOf("/tools/koyo")).toBe(groupOf("/tools/sakura")); // 挑日子：花季
    for (const h of ["/tools/japan-entry", "/tools/power-bank", "/tools/taiwan-customs"]) expect(groupOf(h), h).toBe(groupOf("/tools/luggage-rules")); // 錢與行李
    expect(groupOf("/tools/jr-pass")).toBe("jp-life");
    expect(groupOf("/tools/japan-entry")).toBe("jp-money");
  });

  it("出發前・挑日子＝排日子會看的：連假、天氣、花季雪季、年末年始；在日本＝到了才用得到的", () => {
    for (const h of ["/tools/my-trip", "/tools/japan-weather", "/tools/leave-planner", "/tools/jp-holidays", "/tools/sakura", "/tools/koyo", "/tools/ski-weather", "/tools/japan-new-year", "/tools/sapporo-snow-festival"]) expect(groupOf(h), h).toBe("jp-trip");
    for (const h of ["/tools/jpy", "/tools/japan-tax", "/tools/plug-check", "/tools/tw-jp-parcel"]) expect(groupOf(h), h).toBe("jp-money");
    for (const h of ["/tools/fukuoka-transit-pass", "/tools/fukuoka-garbage", "/tools/japan-earthquake", "/tools/kanji-jp", "/tools/area", "/tools/rent-cost", "/tools/japan-home-cost", "/tools/japan-living-cost"]) expect(groupOf(h), h).toBe("jp-life");
    // 季節工具淡季收成小連結時，主卡也在同一組（不會跨組掛）
    for (const [h, d] of Object.entries(TOOL_DETAILS)) if ("season" in d && d.season) expect(groupOf(d.season.parent), h).toBe(groupOf(h));
  });

  it("工具數只有一個出處：/tools 畫出來的卡＋小連結＝toolCount＝選單（中英、季節內外都一樣）", () => {
    for (const locale of ["zh-Hant", "en"] as const) {
      for (const day of ["2026-12-13", "2027-01-05", "2027-02-12", "2027-06-15"]) {
        const o = buildOverview(locale, {}, day);
        expect(o.ordered.length + o.kids.length, `${locale} ${day}`).toBe(toolCount(locale));
      }
      expect(toolCardCount(locale)).toBe(toolCount(locale));
      // 選單（listedTools）跟 /tools 列的是同一批工具
      const o = buildOverview(locale, {}, "2026-12-13");
      expect(listedTools(locale).map((t) => t.href as string).toSorted(), locale).toEqual([...o.ordered, ...o.kids].map((t) => t.href as string).toSorted());
    }
    // 中文：51 個工具全列；英文：有英文頁的＋只有英文頁的
    expect(toolCount()).toBe(TOOL_PAGES.length);
    expect(toolCount("en")).toBe(TOOL_PAGES.filter((t) => hasPage("en", t)).length + EN_ONLY_TOOL_PAGES.length);
  });

  it("英文清單的判斷（tool-list.ts 只看 hasEnglish、/tools 另外要有英文名）兩邊一致", () => {
    for (const t of TOOL_PAGES) expect(hasPage("en", t), t.href).toBe(hasEnglish(t.href));
  });

  it("每組至少 4 張卡（中文，季節外也是）", () => {
    for (const day of ["2026-12-13", "2027-06-15"]) for (const g of buildOverview("zh-Hant", {}, day).groups) expect(g.tools.length, `${g.id} ${day}`).toBeGreaterThanOrEqual(4);
  });
});

describe("清單合併（2026-12-10）：主卡＋小連結", () => {
  it("inSeason：含頭尾、可跨年，只比 MM-DD", () => {
    expect(inSeason("2026-12-10", "12-01", "01-04")).toBe(true);
    expect(inSeason("2027-01-04", "12-01", "01-04")).toBe(true);
    expect(inSeason("2027-01-05", "12-01", "01-04")).toBe(false);
    expect(inSeason("2026-11-30", "12-01", "01-04")).toBe(false);
    expect(inSeason("2027-06-15", "12-01", "02-11")).toBe(false);
    expect(inSeason("2027-02-11", "12-01", "02-11")).toBe(true);
    expect(inSeason("2027-03-15", "03-01", "04-30")).toBe(true); // 沒跨年
  });

  it("parentOf：季節工具只有季節外才掛（永久子頁 12/13 起沒有）", () => {
    expect(parentOf("/tools/power-bank", "2026-12-10")).toBeUndefined(); // 12/13 升格，不再是行李規定的小連結
    expect(parentOf("/tools/jpy", "2026-12-10")).toBeUndefined();
    expect(parentOf("/tools/japan-new-year", "2026-12-10")).toBeUndefined();
    expect(parentOf("/tools/japan-new-year", "2027-01-05")).toBe("/tools/jp-holidays");
    expect(parentOf("/tools/sapporo-snow-festival", "2027-02-11")).toBeUndefined();
    expect(parentOf("/tools/sapporo-snow-festival", "2027-02-12")).toBe("/tools/ski-weather");
  });

  it("foldCards（中文版）：沒有永久子頁（12/13 全部升格）時每個工具一張卡、沒有小連結", () => {
    const out = foldCards(rankOverview({}, TODAY).groups);
    const cards = out.flatMap((g) => g.tools);
    expect(cards).toHaveLength(TOOL_PAGES.length - Object.keys(TOOL_CHILD_PAGES).length);
    expect(cards.flatMap((c) => c.kids)).toEqual([]);
    for (const g of out) expect(g.tools.length, g.id).toBeGreaterThanOrEqual(4);
  });

  it("foldCards：子頁收進主卡、跨組也收（機制本身；用假資料，TOOL_CHILD_PAGES 現在是空的）", () => {
    const groups = rankOverview({}, TODAY).groups.map((g) => ({ ...g, tools: g.tools.map((t) => (t.href === "/tools/power-bank" || t.href === "/tools/metar" ? { ...t, parent: "/tools/luggage-rules" as typeof t.href } : t)) }));
    const cards = foldCards(groups).flatMap((g) => g.tools);
    expect(cards.find((c) => c.href === "/tools/luggage-rules")?.kids.map((k) => k.href).toSorted()).toEqual(["/tools/metar", "/tools/power-bank"]);
    expect(cards.find((c) => c.href === "/tools/metar")).toBeUndefined();
    expect(cards).toHaveLength(TOOL_PAGES.length - 2);
  });

  it("foldCards：季節外的季節工具收成主卡底下的小連結，季節內照常一張卡", () => {
    const inSeasonCards = foldCards(rankOverview({}, "2026-12-10").groups).flatMap((g) => g.tools).map((c) => c.href);
    expect(inSeasonCards).toContain("/tools/japan-new-year");
    expect(inSeasonCards).toContain("/tools/sapporo-snow-festival");
    const summer = foldCards(rankOverview({}, "2027-06-15").groups).flatMap((g) => g.tools);
    expect(summer.map((c) => c.href)).not.toContain("/tools/japan-new-year");
    expect(summer.find((c) => c.href === "/tools/jp-holidays")?.kids.map((k) => k.href)).toEqual(["/tools/japan-new-year"]);
    expect(summer.find((c) => c.href === "/tools/ski-weather")?.kids.map((k) => k.href)).toEqual(["/tools/sapporo-snow-festival"]);
    expect(summer).toHaveLength(inSeasonCards.length - 2);
  });

  it("foldCards（英文版）：只列有英文頁的工具", () => {
    const has = (t: { href: string }) => hasEnglish(t.href) && !!TOOL_EN[t.href as keyof typeof TOOL_EN];
    const cards = foldCards(rankOverview({}, TODAY).groups, has).flatMap((g) => g.tools);
    const hrefsEn = cards.map((c) => c.href as string);
    expect(hrefsEn).not.toContain("/tools/luggage-rules"); // 沒有英文版
    expect(hrefsEn).toContain("/tools/taiwan-customs");
    expect(hrefsEn).toContain("/tools/japan-entry");
    expect(hrefsEn).not.toContain("/tools/power-bank"); // 只有中日文
    expect(hrefsEn).not.toContain("/tools/jr-pass");
    expect(hrefsEn).not.toContain("/tools/koyo");
    expect(hrefsEn).toContain("/tools/sakura");
    expect(cards.find((c) => c.href === "/tools/sakura")?.kids).toEqual([]);
  });

  it("小連結的瀏覽數加進主卡排序，最常用只放主卡（淡季的年末年始掛在祝日・連假底下）", () => {
    const r = rankOverview({ "/tools/japan-new-year": 40, "/tools/metar": 30, "/tools/jpy": 1 }, "2027-06-15");
    expect(r.popular.map((t) => t.href)).toEqual(["/tools/jp-holidays", "/tools/metar", "/tools/jpy"]);
    expect(r.ranked.some((t) => t.parent)).toBe(false);
    expect(foldCards(r.groups).find((g) => g.id === "jp-trip")?.tools[0].href).toBe("/tools/jp-holidays");
  });
});

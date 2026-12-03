import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_TOOL_PAGES, HUB_MEMBER_PAGES, PAGE_ITEMS, TOOL_PAGES, matchItems } from "@/lib/site/site-map";
import { HUB_IDS, TOOL_HUBS, hubOfHref, hubOfMember } from "@/lib/site/tool-hubs";
import { hasEnglish } from "@/lib/i18n/config";
import { TOOL_EN } from "@/lib/tools/tool-en";
import { toolFaq } from "@/lib/content/tool-faq";

// 小工具整併第二輪（2026-12-03）：三個總覽入口。成員頁網址一個都不能掉，只是不再各自出現在 /tools、選單、首頁入口。
const appDir = path.join(import.meta.dirname, "../../app");

describe("三個總覽入口", () => {
  it("每個總覽在 TOOL_PAGES 一筆；成員頁不在 TOOL_PAGES、在 ALL_TOOL_PAGES；成員網址不重複", () => {
    const memberHrefs = HUB_MEMBER_PAGES.map((p) => p.href as string);
    expect(new Set(memberHrefs).size).toBe(memberHrefs.length);
    for (const id of HUB_IDS) expect(TOOL_PAGES.filter((p) => p.href === TOOL_HUBS[id].href), id).toHaveLength(1);
    for (const h of memberHrefs) {
      expect(TOOL_PAGES.some((p) => p.href === h), `${h} 還在 TOOL_PAGES`).toBe(false);
      expect(ALL_TOOL_PAGES.some((p) => p.href === h), h).toBe(true);
    }
  });

  it("總覽頁的分段剛好涵蓋成員（不多不少、不放錯組）", () => {
    for (const id of HUB_IDS) {
      const listed = TOOL_HUBS[id].sections.flatMap((s) => s.members.map((m) => m.href as string)).toSorted();
      const expected = HUB_MEMBER_PAGES.filter((p) => p.hub === id).map((p) => p.href as string).toSorted();
      expect(listed, id).toEqual(expected);
    }
    for (const p of HUB_MEMBER_PAGES) expect(hubOfMember(p.href), p.href).toBe(p.hub);
    expect(hubOfHref("/tools/air-tools")?.id).toBe("air");
  });

  it("中英文頁面檔案都在、英文版登記、名稱說明有英文、英文字串沒有漢字", () => {
    for (const id of HUB_IDS) {
      const h = TOOL_HUBS[id];
      expect(existsSync(path.join(appDir, `(zh)${h.href}/page.tsx`)), `zh ${h.href}`).toBe(true);
      expect(existsSync(path.join(appDir, `en${h.href}/page.tsx`)), `en ${h.href}`).toBe(true);
      expect(hasEnglish(h.href), h.href).toBe(true);
      expect(TOOL_EN[h.href]?.name, h.href).toBeTruthy();
      expect(toolFaq(h.href).length, `${h.href} 問答`).toBeGreaterThanOrEqual(3);
      expect(toolFaq(h.href, "en").length, `${h.href} 英文問答`).toBe(toolFaq(h.href).length);
      const en = [h.titleEn, h.introEn, h.seoTitleEn, h.seoDescEn, ...h.sections.flatMap((s) => [s.titleEn, ...s.members.flatMap((m) => [m.lineEn, m.nameEn ?? ""])]), ...h.extras.map((e) => e.en)];
      for (const t of en) expect(t, t).not.toMatch(/[぀-ヿ㐀-鿿]/);
      expect(JSON.stringify(h)).not.toContain("李秉威");
    }
  });

  it("英文版總覽只列有英文頁的成員，且每個英文總覽至少有一項", () => {
    for (const id of HUB_IDS) {
      const en = TOOL_HUBS[id].sections.flatMap((s) => s.members).filter((m) => hasEnglish(m.href));
      expect(en.length, id).toBeGreaterThan(0);
      for (const m of en) expect(TOOL_EN[m.href]?.name ?? m.nameEn, m.href).toBeTruthy();
    }
  });

  it("Ctrl+K 搜成員名稱、總覽名稱都找得到（成員網址沒有消失）", () => {
    expect(matchItems(PAGE_ITEMS, "雪祭").some((i) => i.href === "/tools/sapporo-snow-festival")).toBe(true);
    expect(matchItems(PAGE_ITEMS, "機場距離").some((i) => i.href === "/tools/airport-distance")).toBe(true);
    expect(matchItems(PAGE_ITEMS, "水硬度").some((i) => i.href === "/tools/water-hardness")).toBe(true);
    expect(matchItems(PAGE_ITEMS, "日本旅行指南")[0]?.href).toBe("/tools/japan-guide");
    expect(matchItems(PAGE_ITEMS, "機場與航班")[0]?.href).toBe("/tools/air-tools");
    expect(matchItems(PAGE_ITEMS, "台灣開放資料")[0]?.href).toBe("/tools/open-data");
  });
});

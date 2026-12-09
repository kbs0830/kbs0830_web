import type { Route } from "next";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_ITEMS, matchItems } from "@/shared/registry/site-map";
import { ALL_TOOL_PAGES, TOOL_GROUPS, TOOL_PAGES, TOPIC_PAGES } from "@/shared/registry/tool-registry";
import { HUB_IDS, TOOL_HUBS, fillGroup, hubOfHref, hubOfMember } from "@/features/tool-catalog/lib/tool-hubs";
import { TOOL_DETAILS } from "@/features/tool-catalog/lib/tool-details";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { toolFaq } from "@/features/tool-catalog/lib/tool-faq";

// 小工具整併第二輪（2026-12-03）：三個總覽入口。成員頁網址一個都不能掉。
// 同一天稍晚包 B 拆掉入口（成員直接列在 /tools、選單），這三頁改叫「主題頁」留給搜尋。
const appDir = path.join(import.meta.dirname, "../../../app");

describe("三個總覽入口", () => {
  it("主題頁在 TOPIC_PAGES、不在 TOOL_PAGES；成員都在 TOOL_PAGES、在主題頁對應的組（TOOL_GROUPS.topic）、不重複", () => {
    for (const id of HUB_IDS) {
      const h = TOOL_HUBS[id];
      expect(TOPIC_PAGES.filter((p) => p.href === h.href), id).toHaveLength(1);
      expect(TOOL_PAGES.some((p) => p.href === h.href), `${h.href} 還在 TOOL_PAGES`).toBe(false);
      expect(ALL_TOOL_PAGES.some((p) => p.href === h.href), h.href).toBe(true);
      const group = TOOL_GROUPS.find((g) => g.topic === id);
      expect(group, id).toBeTruthy();
      expect(TOPIC_PAGES.find((p) => p.href === h.href)?.group).toBe(group?.id);
      const members = h.sections.flatMap((s) => s.members.map((m) => m.href as string));
      expect(new Set(members).size, id).toBe(members.length);
      for (const m of members) {
        expect(TOOL_PAGES.find((p) => p.href === m)?.group, `${id} 的 ${m}`).toBe(group?.id);
        expect(hubOfMember(m), m).toBe(id);
      }
    }
    expect(hubOfHref("/tools/air-tools")?.id).toBe("air");
  });

  it("飛機與機場、台灣資料地圖兩組的工具全部列在主題頁（主題頁不能漏掉同組的工具）", () => {
    for (const id of ["air", "open-data"] as const) {
      const group = TOOL_GROUPS.find((g) => g.topic === id)!;
      const listed = TOOL_HUBS[id].sections.flatMap((s) => s.members.map((m) => m.href as string)).toSorted();
      expect(listed, id).toEqual(TOOL_PAGES.filter((p) => p.group === group.id).map((p) => p.href as string).toSorted());
    }
  });

  it("同組的新工具沒排進任何一段 → 自動補到最後一段、用 tool-details 的一句話（新增工具不用改 tool-hubs.ts）", () => {
    const air = TOOL_HUBS.air;
    const trimmed = { ...air, sections: air.sections.map((s) => ({ ...s, members: s.members.filter((x) => x.href !== "/tools/metar") })) };
    const last = fillGroup(trimmed).sections.at(-1)!.members.at(-1)!;
    expect(last.href).toBe("/tools/metar");
    expect([last.line, last.lineEn]).toEqual([TOOL_DETAILS["/tools/metar"].line.zh, TOOL_DETAILS["/tools/metar"].line.en]);
    // 日本旅行指南是挑選過的（不是同組全部），不自動補
    expect(fillGroup({ ...TOOL_HUBS["japan-guide"], sections: [] }).sections).toEqual([]);
    // 刻意放在「也可以看」的同組工具不補成成員（不重複列）
    const asExtra = { ...trimmed, extras: [...air.extras, { href: "/tools/metar" as Route, zh: "METAR", en: "METAR" }] };
    expect(fillGroup(asExtra).sections.flatMap((s) => s.members.map((x) => x.href as string))).not.toContain("/tools/metar");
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

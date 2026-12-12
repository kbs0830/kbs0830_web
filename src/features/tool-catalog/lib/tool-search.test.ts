import { describe, expect, it } from "vitest";
import type { Route } from "next";
import { foldCards, rankOverview, splitSeasonal, type OverviewTool } from "@/features/tool-catalog/lib/tools-overview";
import { rankHits, rankRows, scoreItem, type SearchItem } from "@/features/tool-catalog/lib/tool-search";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { hasEnglish } from "@/shared/i18n/config";

// 分開寫：Route 聯集直接 as 會 TS2590
function linkOf(href: string, en: boolean): Route {
  const l: string = en ? `/en${href}` : href;
  return l as Route;
}

// 照 ToolsOverview.tsx 組 items 的方式（畫面順序：組照常用排、組內也是）
function buildItems(en: boolean): SearchItem[] {
  const has = (t: OverviewTool) => !en || (hasEnglish(t.href) && !!TOOL_EN[t.href]);
  const groups = splitSeasonal(foldCards(rankOverview({}, "2026-12-12").groups, has));
  return groups.flatMap((g) =>
    g.tools.flatMap((t) => {
      const item = (x: OverviewTool, parent?: OverviewTool): SearchItem => ({
        href: x.href,
        link: linkOf(x.href, en),
        title: en ? TOOL_EN[x.href].name : x.zh,
        sub: en ? "" : x.en,
        line: en ? x.lineEn : x.line,
        keywords: en ? `${x.lineEn} ${TOOL_EN[x.href]?.desc ?? ""} ${g.en}` : `${x.line} ${x.desc} ${g.zh} ${g.en}`,
        group: t.group,
        ...(parent && { row: parent.href }),
      });
      return [item(t), ...t.kids.map((k) => item(k, t))];
    }),
  );
}

const zh = buildItems(false);
const en = buildItems(true);
const first = (items: SearchItem[], q: string) => rankRows(rankHits(items, q))[0];

describe("scoreItem／rankHits：名稱 > 一句話 > 隱藏字，同級照原順序", () => {
  const mk = (href: string, title: string, line: string, keywords: string): SearchItem => ({ href: href as Route, link: href as Route, title, sub: "", line, keywords, group: "g" });
  const a = mk("/a", "我的日本旅程", "天氣、連假一起看", "長說明 地震");
  const b = mk("/b", "日本地震即時", "最近的地震", "");
  const c = mk("/c", "地震包", "", "");
  it("分級", () => {
    expect(scoreItem(c, "地震")).toBe(0);
    expect(scoreItem(b, "地震")).toBe(1);
    expect(scoreItem(mk("/d", "x", "有地震", ""), "地震")).toBe(2);
    expect(scoreItem(a, "地震")).toBe(3);
    expect(scoreItem(a, "不存在")).toBe(-1);
  });
  it("名稱命中排在說明命中前面，即使畫面順序在後", () => {
    expect(rankHits([a, b, c], "地震").map((h) => h.item.href)).toEqual(["/c", "/b", "/a"]);
  });
  it("同級保留原順序", () => {
    expect(rankHits([b, mk("/e", "東京地震", "", "")], "地震").map((h) => h.item.href)).toEqual(["/b", "/e"]);
  });
});

describe("真實清單：Enter 開的第一列", () => {
  it("地震 → japan-earthquake；連假 → jp-holidays", () => {
    expect(first(zh, "地震")).toBe("/tools/japan-earthquake");
    expect(first(zh, "連假")).toBe("/tools/jp-holidays");
  });
  it("英文：earthquake／holiday", () => {
    // 地震工具還沒有英文頁，英文版搜 earthquake 不該把「別的」工具當結果
    expect(en.some((i) => i.href === "/tools/japan-earthquake")).toBe(false);
    expect(first(en, "holiday")).toBe("/tools/jp-holidays");
  });
  it("原本會中的搜尋還是中：METAR、退稅、畳", () => {
    for (const q of ["metar", "退稅", "畳"]) expect(rankHits(zh, q).length, q).toBeGreaterThan(0);
    expect(rankHits(en, "tatami").length).toBeGreaterThan(0);
  });
  it("沒中回空、空字串不排", () => {
    expect(rankHits(zh, "zzzzqq")).toEqual([]);
    expect(rankRows([])).toEqual([]);
  });
});

describe("同義詞（S-13）", () => {
  it("垃圾／ごみ、換匯／匯率、櫻花／賞櫻互相找得到", () => {
    expect(first(zh, "ごみ")).toBe(first(zh, "垃圾"));
    expect(rankHits(zh, "賞櫻").length).toBeGreaterThan(0);
    expect(first(zh, "匯率")).toBeDefined();
  });
  it("原字命中的排在同義詞才命中的前面", () => {
    const mk = (href: string, title: string, keywords: string): SearchItem => ({ href: href as Route, link: href as Route, title, sub: "", keywords, group: "g" });
    const a = mk("/a", "ごみ分類", "");
    const b = mk("/b", "我的垃圾", "");
    expect(rankHits([a, b], "垃圾").map((h) => h.item.href)).toEqual(["/b", "/a"]);
  });
  it("日本指南：日本旅行那一組的工具都找得到", () => {
    const hits = rankHits(zh, "日本指南");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.item.group === "jp-trip")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 2026-12-12：總覽標題寫 41 個、搜尋框提示寫 46 個（一個數卡片、一個數卡片＋小連結）。
// 兩處都來自同一個 total；2026-12-13 起 total＝shared/registry/tool-list.ts 的 toolCount（右上角選單也讀它）。
// 這支擋「有人把搜尋框改回自己數 items」「總覽、選單又各自數」。數字本身對不對（＝畫出來的卡＋小連結）在 tools-overview.test。
describe("/tools 的工具數只有一個來源", () => {
  const overview = readFileSync("src/features/tool-catalog/components/ToolsOverview.tsx", "utf8");
  const search = readFileSync("src/features/tool-catalog/components/ToolSearch.tsx", "utf8");
  const menu = readFileSync("src/shared/layout/SiteIndex.tsx", "utf8");
  it("標題（中英）與搜尋框都用 total＝toolCount(locale)", () => {
    expect(overview).toContain("const total = toolCount(locale);");
    expect(overview.match(/\$\{total\}/g)?.length).toBe(2);
    expect(overview).toContain("total={total}");
    expect(overview).not.toMatch(/\$\{ordered\.length\}/);
  });
  it("右上角選單的清單與（N）讀 listedTools（同一個出處），不再自己篩 TOOL_PAGES", () => {
    expect(menu).toContain("listedTools(");
    expect(menu).not.toMatch(/TOOL_PAGES\.filter/);
  });
  it("搜尋框的文字不再用 items.length 當工具數", () => {
    expect(search).not.toMatch(/\$\{items\.length\}/);
    expect(search).toContain("${total}");
  });
});

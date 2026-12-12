import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 2026-12-12：總覽標題寫 41 個、搜尋框提示寫 46 個（一個數卡片、一個數卡片＋小連結）。
// 兩處現在都來自 ToolsOverview 的同一個 ordered.length；這支擋「有人把搜尋框改回自己數 items」。
describe("/tools 的工具數只有一個來源", () => {
  const overview = readFileSync("src/features/tool-catalog/components/ToolsOverview.tsx", "utf8");
  const search = readFileSync("src/features/tool-catalog/components/ToolSearch.tsx", "utf8");
  it("標題（中英）與搜尋框都用 ordered.length", () => {
    expect(overview.match(/\$\{ordered\.length\}/g)?.length).toBe(2);
    expect(overview).toContain("total={ordered.length}");
  });
  it("搜尋框的文字不再用 items.length 當工具數", () => {
    expect(search).not.toMatch(/\$\{items\.length\}/);
    expect(search).toContain("${total}");
  });
});

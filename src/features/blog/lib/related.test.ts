import { describe, expect, it } from "vitest";
import { getAllPosts } from "@/features/blog/lib/blog";
import { breadcrumbLd, webApplicationLd } from "@/shared/site/json-ld";
import { POST_TOOLS, postsForTool, toolsForPost } from "@/features/blog/lib/related";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";

describe("文章 ↔ 工具對應表（V8）", () => {
  it("對應表裡的文章、工具都真的存在（改名、刪掉會在這裡抓到）", () => {
    const slugs = new Set(getAllPosts().map((p) => p.slug));
    const tools = new Set<string>(ALL_TOOL_PAGES.map((t) => t.href));
    for (const [slug, hrefs] of Object.entries(POST_TOOLS)) {
      expect(slugs.has(slug), `文章 ${slug} 不存在`).toBe(true);
      for (const h of hrefs) expect(tools.has(h), `工具 ${h} 不在 TOOL_PAGES／城市頁清單`).toBe(true);
    }
  });

  it("兩個方向查得到彼此", () => {
    expect(toolsForPost("tailwind-v4-bracket-var")).toEqual(["/tools/csp"]);
    expect(postsForTool("/tools/csp")).toContain("task-scheduler-72-hours");
    expect(postsForTool("/tools/ai-crawlers").sort()).toEqual(["ci-polluted-stats", "visitor-stats-bot-pollution"]); // 2026-11-30 UA 判斷併進爬蟲檢查
    expect(toolsForPost("no-such-post")).toEqual([]);
  });
});

describe("結構化資料（V7）", () => {
  it("麵包屑：位置從 1 開始、網址是完整的", () => {
    const ld = breadcrumbLd([
      { name: "首頁", path: "" },
      { name: "小工具", path: "/tools" },
    ]);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "首頁", item: "https://kbs0830.com" },
      { "@type": "ListItem", position: 2, name: "小工具", item: "https://kbs0830.com/tools" },
    ]);
  });

  it("WebApplication：免費、不含人名", () => {
    const ld = webApplicationLd({ name: "CSP 標頭解讀", description: "說明", path: "/tools/csp" });
    expect(ld).toMatchObject({ "@type": "WebApplication", isAccessibleForFree: true, url: "https://kbs0830.com/tools/csp", offers: { price: "0" } });
    expect(JSON.stringify(ld)).not.toContain("李秉威");
  });
});

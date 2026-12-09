import { describe, expect, it } from "vitest";
import { TOOL_FAQ, toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { faqPageLd } from "@/shared/site/json-ld";
import { faqMarkdown, markdownPaths, renderMarkdown } from "@/features/seo/lib/markdown";

describe("工具頁常見問答", () => {
  it("每個 /tools/ 工具都有 2 題以上，key 對得到 TOOL_PAGES", () => {
    const slugs = ALL_TOOL_PAGES.filter((t) => t.href.startsWith("/tools/")).map((t) => t.href.slice("/tools/".length));
    for (const slug of slugs) {
      const n = TOOL_FAQ[slug]?.length ?? 0;
      // 2026-12-07 使用者：頁尾 FAQ 只留直接相關的 2～3 題（feedback_page_tail_minimal），下限從 3 降到 2
      expect(n, slug).toBeGreaterThanOrEqual(2);
      expect(n, slug).toBeLessThanOrEqual(24); // 小工具整併後一頁有兩～五個工具的問答（csp 頁 5 個分頁共 20 題）
    }
    for (const slug of Object.keys(TOOL_FAQ)) expect(slugs, slug).toContain(slug);
  });

  it("稅率、規定類（截至 2026-12）一定附官方出處，出處是 https 網址", () => {
    for (const [slug, items] of Object.entries(TOOL_FAQ)) {
      for (const i of items) {
        if (i.a.includes("截至 2026-12")) expect(i.source, `${slug}: ${i.q}`).toBeTruthy();
        if (i.source) expect(i.source.url, slug).toMatch(/^https:\/\//);
      }
    }
  });

  it("沒有中文本名、雷達位置，問題不重複", () => {
    for (const [slug, items] of Object.entries(TOOL_FAQ)) {
      const text = JSON.stringify(items);
      expect(text, slug).not.toContain("李秉威");
      expect(text, slug).not.toMatch(/雷達.{0,6}(位置|座標|家)/);
      expect(new Set(items.map((i) => i.q)).size, slug).toBe(items.length);
    }
  });

  it("英文欄位沒填就不顯示；兩個欄位都有才顯示", () => {
    // jpy 只有部分問答有英文（2026-12-02「常用金額」兩題）：沒有英文欄位的那幾題不能出現在英文頁
    const en = toolFaq("/en/tools/jpy", "en");
    expect(en.length).toBeGreaterThan(0);
    expect(en.length).toBeLessThan(toolFaq("/tools/jpy").length);
    for (const i of en) expect(i.q).not.toMatch(/[぀-鿿]/);
    expect(toolFaq("/tools/jpy").length).toBeGreaterThan(0);
  });

  it("FAQPage JSON-LD 的問答跟頁面是同一份", () => {
    const items = toolFaq("/tools/jpy");
    const ld = faqPageLd(items);
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(items.length);
    expect(ld.mainEntity[0].acceptedAnswer.text).toBe(items[0].a);
  });

  it("工具頁有 Markdown 版，帶問答與出處", () => {
    expect(markdownPaths()).toContain("tools/japan-tax");
    const md = renderMarkdown("tools/japan-tax")!;
    expect(md).toContain("## 常見問答");
    expect(md).toContain("nta.go.jp");
    expect(faqMarkdown("/tools/nope")).toBe("");
    expect(renderMarkdown("tools/nope")).toBeNull();
  });
});

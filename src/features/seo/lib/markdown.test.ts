import { describe, expect, it } from "vitest";
import { markdownPaths, renderMarkdown } from "@/features/seo/lib/markdown";
import { projects } from "@/features/projects/lib/projects";

describe("Markdown for Agents", () => {
  // 這兩個把 markdownPaths() 每一頁都 render 一次（頁數隨文章、工具一直變多）：單獨跑約 2 秒，全套平行跑或 Renovate pr-check 時
  // 會超過預設 5 秒（2026-12-08 PR #3 就因此失敗），所以放寬到 30 秒；真的卡住還是會失敗
  it("每個列出的路徑都產生得出 Markdown，而且帶原始網頁連結", { timeout: 30_000 }, () => {
    for (const path of markdownPaths()) {
      const md = renderMarkdown(path);
      expect(md, path).toBeTruthy();
      expect(md!.startsWith("# "), path).toBe(true);
      // 英文版（en、en/…，2026-12-01）的頁尾是英文；兩種都要指回自己那一頁
      const label = path === "en" || path.startsWith("en/") ? "Original page: " : "原始網頁：";
      expect(md, path).toContain(`${label}https://kbs0830.com${path ? `/${path}` : ""}`);
    }
  });

  it("所有作品、首頁、履歷、now、uses、blog 都有 Markdown 版", () => {
    const paths = markdownPaths();
    for (const p of projects) expect(paths).toContain(`projects/${p.slug}`);
    for (const p of ["", "resume", "now", "uses", "flights", "blog"]) expect(paths).toContain(p);
  });

  it("每一頁的 Markdown 版都帶中文本名，AI 才對得上這個人（只有 AI 會讀，頁面上不顯示）", { timeout: 30_000 }, () => {
    for (const path of markdownPaths()) {
      expect(renderMarkdown(path), path).toContain("李秉威");
    }
    expect(renderMarkdown("")!.split("\n")[0]).toBe("# PINGWEI LI（李秉威）");
  });

  it("有架構圖的作品把 Mermaid 原始碼放進 ```mermaid 區塊", () => {
    const withDiagram = projects.find((p) => p.detail?.architectureDiagram)!;
    const md = renderMarkdown(`projects/${withDiagram.slug}`)!;
    expect(md).toContain("```mermaid\n" + withDiagram.detail!.architectureDiagram);
  });

  it("段落附圖（2026-12-08）也放進 Markdown：圖的標題、mermaid 區塊、圖說，中英兩版都有", () => {
    const p = projects.find((x) => x.detail?.sections.some((s) => s.diagram))!;
    const zh = renderMarkdown(`projects/${p.slug}`)!;
    const en = renderMarkdown(`en/projects/${p.slug}`)!;
    for (const s of p.detail!.sections.filter((x) => x.diagram)) {
      expect(zh).toContain(`**${s.diagram!.title}**`);
      expect(zh).toContain("```mermaid\n" + s.diagram!.chart + "\n```");
      if (s.diagram!.caption) expect(zh).toContain(s.diagram!.caption);
    }
    expect(en.match(/```mermaid/g)?.length).toBe(zh.match(/```mermaid/g)?.length);
  });

  it("不存在的頁面回 null（route 會回 404）", () => {
    for (const path of ["nope", "projects/nope", "blog/nope", "projects/a/b", "api"]) {
      expect(renderMarkdown(path), path).toBeNull();
    }
  });
});

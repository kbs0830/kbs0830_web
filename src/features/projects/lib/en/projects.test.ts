import { describe, expect, it } from "vitest";
import { projects } from "@/features/projects/lib/projects";
import { projectDetailEn, projectLiveEn } from "./projects";

// 作品頁英文內容（2026-12-01 雙語版）跟中文版的結構要一樣：中文加了段落、條目，英文沒跟上就擋下來
describe("作品頁英文內容", () => {
  for (const p of projects) {
    it(`${p.slug}：有英文版、結構跟中文一樣、沒有漏翻`, () => {
      const zh = p.detail!;
      const en = projectDetailEn[p.slug];
      expect(en, "features/projects/lib/en/projects.ts 少了這個作品").toBeDefined();
      expect(en.sections.length).toBe(zh.sections.length);
      zh.sections.forEach((s, i) => {
        expect(en.sections[i].body.length, `第 ${i + 1} 段的條數`).toBe(s.body.length);
        expect(en.sections[i].links?.length ?? 0, `第 ${i + 1} 段的連結`).toBe(s.links?.length ?? 0);
        expect(en.sections[i].images?.map((img) => img.src) ?? [], `第 ${i + 1} 段的圖`).toEqual(s.images?.map((img) => img.src) ?? []);
        // 段落附圖（2026-12-08）：中文有圖的段落英文也要有，而且 Mermaid 標籤也要是英文（下面的漢字檢查涵蓋）
        expect(!!en.sections[i].diagram, `第 ${i + 1} 段的 Mermaid 圖`).toBe(!!s.diagram);
      });
      expect(!!en.caseStudy).toBe(!!zh.caseStudy);
      if (zh.caseStudy) {
        expect(en.caseStudy!.decisions.length).toBe(zh.caseStudy.decisions.length);
        expect(en.caseStudy!.tradeoffs?.length ?? 0).toBe(zh.caseStudy.tradeoffs?.length ?? 0);
        expect(en.caseStudy!.results.length).toBe(zh.caseStudy.results.length);
        expect(en.caseStudy!.lessons?.length ?? 0).toBe(zh.caseStudy.lessons?.length ?? 0);
      }
      expect(!!en.architectureDiagram).toBe(!!zh.architectureDiagram);
      expect(!!en.architectureCaption).toBe(!!zh.architectureCaption);
      expect(!!en.context).toBe(!!zh.context);
      expect(JSON.stringify(en)).not.toMatch(/\p{Script=Han}/u);
      if (p.live) expect(projectLiveEn[p.slug], "live 連結的英文").toBeDefined();
    });
  }

  it("沒有多出不存在的作品", () => {
    const slugs = new Set(projects.map((p) => p.slug));
    expect(Object.keys(projectDetailEn).filter((s) => !slugs.has(s))).toEqual([]);
  });
});

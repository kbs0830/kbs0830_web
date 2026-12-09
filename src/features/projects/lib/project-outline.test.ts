import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detailCharts, projects } from "@/features/projects/lib/projects";
import { projectDetailEn } from "@/features/projects/lib/en/projects";
import { buildProjectOutline, detailTextLength, needsToc } from "./project-outline";

// 作品頁 case study 版型（2026-12-01 改版）：既有內容只歸位、不能掉段落；中英兩版結構（含 #錨點）一樣

const sectionsIn = (parts: ReturnType<typeof buildProjectOutline>) =>
  parts.flatMap((p) => [p.lead, ...p.subs.map((s) => s.block)]).filter((b) => b?.type === "section");

describe("作品頁的段落歸位", () => {
  for (const p of projects) {
    const zh = p.detail!;
    const en = projectDetailEn[p.slug];
    const zhParts = buildProjectOutline(zh, zh);
    const enParts = buildProjectOutline(zh, en);

    it(`${p.slug}：每一段都還在、只出現一次，中英結構一樣`, () => {
      expect(sectionsIn(zhParts)).toHaveLength(zh.sections.length);
      expect(sectionsIn(enParts)).toHaveLength(en.sections.length);
      const ids = (parts: typeof zhParts) => parts.flatMap((x) => [x.id, ...x.subs.map((s) => s.id)]);
      expect(ids(enParts)).toEqual(ids(zhParts));
      expect(new Set(ids(zhParts)).size, "錨點不能重複").toBe(ids(zhParts).length);
      for (const id of ids(zhParts)) expect(id).toMatch(/^[a-z0-9-]+$/);
    });

    if (zh.caseStudy) {
      it(`${p.slug}：大段落照「背景 → 做法 → 結果 → 學到的」排，沒內容的不出現`, () => {
        const order = ["background", "approach", "results", "lessons"];
        const got = zhParts.map((x) => x.id);
        expect(got).toEqual(order.filter((id) => got.includes(id)));
        expect(got[0]).toBe("background");
        expect(got.includes("lessons")).toBe(!!zh.caseStudy!.lessons?.length);
        // 原本 caseStudy 的每一塊都要有地方放
        expect(zhParts.find((x) => x.id === "results")?.lead).toEqual({ type: "bullets", items: zh.caseStudy!.results });
        const approach = zhParts.find((x) => x.id === "approach")!;
        expect(approach.subs.some((s) => s.id === "decisions")).toBe(true);
        expect(approach.subs.some((s) => s.id === "tradeoffs")).toBe(!!zh.caseStudy!.tradeoffs?.length);
        expect(approach.subs.some((s) => s.id === "architecture")).toBe(!!zh.architectureDiagram);
      });
    }

    it(`${p.slug}：英文版看得到的標題沒有漢字`, () => {
      for (const part of enParts) {
        expect(part.en).not.toMatch(/\p{Script=Han}/u);
        for (const s of part.subs) expect(s.en).not.toMatch(/\p{Script=Han}/u);
      }
    });
  }

  it("多張圖的作品（kbs0830-web，2026-12-08）：架構圖是圖 1，段落附圖接著編號；中英一樣；圖的原始碼不算進字數", () => {
    const p = projects.find((x) => x.slug === "kbs0830-web")!;
    const zh = p.detail!;
    const figuresOf = (parts: ReturnType<typeof buildProjectOutline>) =>
      parts.flatMap((x) => [x.lead, ...x.subs.map((s) => s.block)]).flatMap((b) => (b && (b.type === "diagram" || b.type === "section") && b.figure ? [b.figure] : []));
    const total = zh.sections.filter((s) => s.diagram).length + (zh.architectureDiagram ? 1 : 0);
    expect(total).toBeGreaterThan(1);
    expect(figuresOf(buildProjectOutline(zh, zh))).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    expect(figuresOf(buildProjectOutline(zh, projectDetailEn[p.slug]))).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    const withoutCharts = { ...zh, sections: zh.sections.map((s) => ({ ...s, diagram: s.diagram ? { ...s.diagram, chart: "" } : undefined })) };
    expect(detailTextLength(zh)).toBe(detailTextLength(withoutCharts));
  });

  it("只有一張圖的作品不編號（版面跟以前一樣）", () => {
    for (const p of projects) {
      const d = p.detail!;
      if (detailCharts(d).length !== 1) continue;
      const parts = buildProjectOutline(d, d);
      const blocks = parts.flatMap((x) => [x.lead, ...x.subs.map((s) => s.block)]);
      for (const b of blocks) if (b && (b.type === "diagram" || b.type === "section")) expect(b.figure).toBeUndefined();
    }
  });

  it("標了 result 的段落放進「結果」", () => {
    const aqi = projects.find((p) => p.slug === "aqi-classification")!.detail!;
    const parts = buildProjectOutline(aqi, aqi);
    const results = parts.find((x) => x.id === "results")!;
    // 跟大標題同名的段落改叫「結果細節」，錨點加 -2 不撞大標題
    expect(results.subs.map((s) => [s.id, s.zh, s.en])).toEqual([["results-2", "結果細節", "Details"]]);
    expect(parts.find((x) => x.id === "approach")!.subs.map((s) => s.zh)).toEqual(["關鍵決定", "做法細節", "取捨與限制"]);
  });

  it("有架構圖時，「架構 · Architecture」段落改叫「架構細節」", () => {
    const web = projects.find((p) => p.slug === "kbs0830-web")!.detail!;
    const subs = buildProjectOutline(web, web).find((x) => x.id === "approach")!.subs;
    expect(subs.slice(0, 3).map((s) => s.zh)).toEqual(["關鍵決定", "架構圖", "架構細節"]);
  });

  it("學習記錄（沒有 caseStudy）一段一個大標題", () => {
    const school = projects.find((p) => p.slug === "school")!.detail!;
    const parts = buildProjectOutline(school, school);
    expect(parts.map((x) => x.zh)).toEqual(school.sections.map((s) => s.heading));
  });

  it("目錄門檻：長的頁面才有，中英兩頁一致", () => {
    const withToc = projects.filter((p) => needsToc(p.detail!, buildProjectOutline(p.detail!, p.detail!))).map((p) => p.slug);
    for (const p of projects) {
      expect(needsToc(p.detail!, buildProjectOutline(p.detail!, projectDetailEn[p.slug])), p.slug).toBe(withToc.includes(p.slug));
    }
    // 最長的兩頁一定要有、最短的學習記錄不用；中間的改門檻時再看
    expect(withToc).toEqual(expect.arrayContaining(["kbs0830-web", "fr24-receiver", "school"]));
    expect(withToc).not.toContain("vocational-records");
  });
});

describe("作品的摘要卡、相關文章資料", () => {
  const blogDir = path.join(process.cwd(), "content", "blog");

  for (const p of projects) {
    it(`${p.slug}：相關文章都存在、不重複`, () => {
      const posts = p.relatedPosts ?? [];
      expect(new Set(posts).size).toBe(posts.length);
      for (const slug of posts) expect(fs.existsSync(path.join(blogDir, `${slug}.mdx`)), `content/blog/${slug}.mdx`).toBe(true);
    });

    it(`${p.slug}：期間的英文沒有漢字`, () => {
      if (p.period) expect(p.period.en).not.toMatch(/\p{Script=Han}/u);
    });
  }

  // 2026-11-25 使用者：「FoodLens Advisor 與活動報名系統這兩個都廢棄了」——網站上不能寫成維護中／持續開發
  it("停止維護的作品不寫成維護中", () => {
    for (const slug of ["foodlens-advisor", "ticketing-system"]) {
      const p = projects.find((x) => x.slug === slug)!;
      expect(p.status).toBe("完成");
      const text = JSON.stringify([p, projectDetailEn[slug]]);
      expect(text).not.toMatch(/維護中|持續(開發|維護|更新)|仍在開發|開發中/);
      expect(text).not.toMatch(/actively maintained|still maintain|under (active )?development|ongoing development/i);
      expect(p.period?.zh ?? "").not.toMatch(/起|至今/);
    }
  });
});

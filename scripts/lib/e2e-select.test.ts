import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { globToRegExp, loadMap, selectSpecs, listSpecs } = require("./e2e-select.js") as typeof import("./e2e-select.js");
const repo = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

const map = loadMap();
const available = listSpecs(repo);
const pick = (...files: string[]) => selectSpecs(files, map, available);

describe("globToRegExp", () => {
  it("* 不跨資料夾、** 跨資料夾、括號是字面文字", () => {
    expect(globToRegExp("src/*.ts").test("src/a.ts")).toBe(true);
    expect(globToRegExp("src/*.ts").test("src/x/a.ts")).toBe(false);
    expect(globToRegExp("src/**").test("src/x/y/a.ts")).toBe(true);
    expect(globToRegExp("**/*.md").test("README.md")).toBe(true);
    expect(globToRegExp("**/*.md").test("a/b/c.md")).toBe(true);
    expect(globToRegExp("**/*.md").test("a/b/c.mdx")).toBe(false);
    expect(globToRegExp("src/app/(zh)/tools/**").test("src/app/(zh)/tools/cron/page.tsx")).toBe(true);
  });
});

describe("e2e-map.json", () => {
  it("每個提到的 spec 都存在", () => {
    const names = new Set<string>([...map.smoke, ...Object.values<string[]>(map.groups).flat()]);
    for (const r of map.rules) for (const s of r.specs ?? []) names.add(s);
    for (const g of map.rules.flatMap((r: { groups?: string[] }) => r.groups ?? [])) expect(map.groups[g], `groups.${g}`).toBeDefined();
    expect([...names].filter((n) => !available.includes(n))).toEqual([]);
  });
  it("每個 spec 至少被規則用到一次（perf-budget 預設跳過，不算）", () => {
    const used = new Set<string>([...map.smoke, ...Object.values<string[]>(map.groups).flat()]);
    for (const r of map.rules) for (const s of r.specs ?? []) used.add(s);
    expect(available.filter((s) => !used.has(s) && s !== "perf-budget")).toEqual([]);
  });
});

describe("selectSpecs", () => {
  it("只改文件／文章草稿／技能檔：一個都不跑", () => {
    const r = pick("README.md", "docs/x.md", ".claude/skills/kbs-testing/SKILL.md", "content/drafts/a.mdx", "scripts/foo.js", "src/lib/format.test.ts");
    expect(r.specs).toEqual([]);
    expect(r.ignored).toHaveLength(6);
  });
  it("什麼都沒改：一個都不跑", () => {
    expect(pick().specs).toEqual([]);
  });
  it("只改一個工具頁：該頁 spec＋smoke，不會拉進整組工具測試", () => {
    const r = pick("src/app/(zh)/tools/kanji-n5/page.tsx");
    expect(r.specs).toContain("kanji-n5");
    for (const s of map.smoke) expect(r.specs).toContain(s);
    expect(r.specs).not.toContain("tools-new");
    expect(r.specs).not.toContain("blog-article");
  });
  it("改到共用元件：smoke＋共用組", () => {
    const r = pick("src/components/layout/NavBar.tsx");
    expect(r.specs).toEqual(expect.arrayContaining(["navbar", "privacy", "i18n", "quick-jump", "visual-guard"]));
    expect(r.specs).not.toContain("kanji-n5");
  });
  it("改 spec 本身：那支＋smoke", () => {
    const r = pick("e2e/terminal-mode.spec.ts");
    expect(r.specs).toContain("terminal-mode");
  });
  it("改 helpers／playwright 設定：標記整套", () => {
    expect(pick("e2e/helpers.ts").all).toBe(true);
    expect(pick("playwright.config.ts").all).toBe(true);
  });
  it("規則沒涵蓋的 src 檔：保守跑 smoke", () => {
    const r = pick("src/lib/totally-new/thing.ts");
    expect(r.specs).toEqual([...map.smoke].toSorted());
  });
  it("文章：blog 組＋smoke", () => {
    const r = pick("content/blog/foo.mdx");
    expect(r.specs).toEqual(expect.arrayContaining(["blog-article", "post-feedback", "privacy"]));
  });
  it("Windows 路徑反斜線也認得", () => {
    expect(pick("src\\app\\(zh)\\tools\\era\\page.tsx").specs).toContain("tools-new");
  });
  it("理由有記錄", () => {
    expect(pick("src/app/(zh)/tools/era/page.tsx").reasons["tools-new"]).toEqual(["src/app/(zh)/tools/era/page.tsx"]);
  });
});

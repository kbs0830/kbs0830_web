import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { pickScanPaths } from "../../e2e/sitemap-scan";

const require = createRequire(import.meta.url);
const { globToRegExp, loadMap, selectSpecs, listSpecs, listTools, scanScope } = require("./e2e-select.js") as typeof import("./e2e-select.js");
const repo = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

const map = loadMap();
const available = listSpecs(repo);
const tools = listTools(repo);
const pick = (...files: string[]) => selectSpecs(files, map, available, tools);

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
    // 跟工具目錄同名的 spec 由慣例挑到（conventionSpec），不用寫規則
    for (const t of tools) used.add(t);
    expect(available.filter((s) => !used.has(s) && s !== "perf-budget")).toEqual([]);
  });
});

describe("selectSpecs", () => {
  it("只改文件／文章草稿／技能檔：一個都不跑", () => {
    const r = pick("README.md", "docs/x.md", ".claude/skills/kbs-testing/SKILL.md", "content/drafts/a.mdx", "scripts/foo.js", "src/shared/format.test.ts");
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
    const r = pick("src/shared/layout/NavBar.tsx");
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
    const r = pick("src/features/totally-new/thing.ts");
    expect(r.specs).toEqual([...map.smoke].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  it("文章：blog 組＋smoke", () => {
    const r = pick("content/blog/foo.mdx");
    expect(r.specs).toEqual(expect.arrayContaining(["blog-article", "post-feedback", "privacy"]));
  });
  it("Windows 路徑反斜線也認得", () => {
    expect(pick("src\\app\\(zh)\\tools\\area\\page.tsx").specs).toContain("tools-new");
  });
  it("慣例：改到工具目錄（中英日）或同名的 components／lib，自動跑同名 spec；新工具不用加規則", () => {
    // 假裝新增一個工具 foo：沒有任何規則提到它，只要有 e2e/foo.spec.ts、src/app/(zh)/tools/foo
    const avail = [...available, "foo"];
    const r = selectSpecs(["src/app/(zh)/tools/foo/page.tsx", "src/features/foo/components/FooView.tsx", "src/features/foo/lib/model.ts"], map, avail, [...tools, "foo"]);
    expect(r.specs).toContain("foo");
    expect(r.reasons.foo).toHaveLength(3);
    for (const s of map.smoke) expect(r.specs).toContain(s);
    // 英文、日文頁也算；以前 src/app/en/tools/** 的規則排在前面，改英文版 /tools/mrt 只跑 i18n、不跑 mrt
    expect(pick("src/app/en/tools/mrt/page.tsx").specs).toEqual(expect.arrayContaining(["mrt", "i18n-tools-b"]));
    expect(pick("src/app/(zh)/tools/japan-weather/page.tsx").specs).toContain("japan-weather");
    // src/shared、或不是工具名的資料夾不套（src/shared/i18n 不會因為有 i18n.spec 就算慣例）
    expect(pick("src/shared/i18n/config.ts").reasons.i18n?.some((x) => x.includes("慣例"))).toBeFalsy();
    // 沒有同名 spec 的工具不會冒出不存在的 spec
    expect(selectSpecs(["src/app/(zh)/tools/bar/page.tsx"], map, available, tools).specs).not.toContain("bar");
  });
  it("理由有記錄", () => {
    expect(pick("src/app/(zh)/tools/area/page.tsx").reasons["tools-new"]).toEqual(["src/app/(zh)/tools/area/page.tsx"]);
  });
});

describe("工人模式（deferAll／quick）", () => {
  it("改到 e2e/helpers.ts：總機回 all，工人不跑整套、只有 smoke 加對照表挑到的", () => {
    const m = selectSpecs(["e2e/helpers.ts"], map, available);
    const w = selectSpecs(["e2e/helpers.ts"], map, available, undefined, { deferAll: true });
    expect(m.all).toBe(true);
    expect(w).toMatchObject({ all: false, deferredAll: true });
    expect(w.specs.length).toBeGreaterThan(0);
    expect(w.specs.length).toBeLessThan(available.length);
  });
  it("一般改動 deferAll 不影響結果", () => {
    const f = ["src/app/(zh)/tools/area/page.tsx"];
    expect(selectSpecs(f, map, undefined, undefined, { deferAll: true }).specs).toEqual(selectSpecs(f, map).specs);
  });
  it("scanScope quick：共用元件有改也不升成 full，記在 deferred，改到的頁照收", () => {
    const r = scanScope(["src/shared/ui/Modal.tsx", "src/app/(zh)/tools/jpy/page.tsx"], map, { quick: true });
    expect(r).toMatchObject({ full: false, routes: ["/tools/jpy"], deferred: "src/shared/ui/Modal.tsx" });
  });
});

describe("scanScope（全站掃描 csp／a11y-sitemap／overflow-320 的範圍）", () => {
  it("全域樣式、layout、共用元件、依賴有改：每頁都掃", () => {
    for (const f of ["src/app/globals.css", "src/app/layout.tsx", "src/shared/ui/Modal.tsx", "src/shared/layout/NavBar.tsx", "src/shared/i18n/ui.ts", "pnpm-lock.yaml", "e2e/sitemap-scan.ts"]) {
      expect(scanScope([f], map).full, f).toBe(true);
    }
  });
  it("改到某一頁：只加那一頁的路由", () => {
    expect(scanScope(["src/app/(zh)/tools/jpy/page.tsx"], map)).toMatchObject({ full: false, routes: ["/tools/jpy"] });
    expect(scanScope(["src/app/en/tools/jpy/page.tsx"], map).routes).toEqual(["/en/tools/jpy"]);
    expect(scanScope(["src/app/(zh)/blog/[slug]/page.tsx"], map).routes).toEqual(["/blog"]);
    expect(scanScope(["src/app/(zh)/page.tsx", "src/app/en/page.tsx"], map).routes).toEqual(["/", "/en"]);
    expect(scanScope(["content/blog/foo.en.mdx"], map).routes).toEqual(["/blog/foo", "/en/blog/foo"]);
    expect(scanScope(["src/features/home/components/Hero.tsx"], map).routes).toEqual(["/", "/en"]);
  });
  it("API、lib、文件：沒有要加的頁", () => {
    expect(scanScope(["src/app/api/x/route.ts", "src/features/foo/lib/foo.ts", "README.md"], map)).toMatchObject({ full: false, routes: [] });
  });
});

describe("pickScanPaths（掃哪些頁）", () => {
  const all = [
    "/", "/en", "/uses", "/en/uses",
    ...Array.from({ length: 30 }, (_, i) => `/blog/post-${String(i).padStart(2, "0")}`),
    ...Array.from({ length: 10 }, (_, i) => `/tools/tool-${i}`),
    ...Array.from({ length: 20 }, (_, i) => `/tools/airport-distance/r${i}`),
  ];
  it("full（預設）一頁都不少", () => {
    expect(pickScanPaths(all, { mode: "full" })).toEqual(all);
  });
  it("quick：同模板每族 3 頁（第一、中間、最後）、/tools 隔一頁、單獨頁面全留", () => {
    const q = pickScanPaths(all, { mode: "quick", routes: [] });
    expect(q.filter((p) => p.startsWith("/blog/"))).toEqual(["/blog/post-00", "/blog/post-15", "/blog/post-29"]);
    expect(q.filter((p) => p.startsWith("/tools/airport-distance/"))).toHaveLength(3);
    expect(q.filter((p) => /^\/tools\/tool-/.test(p))).toHaveLength(5);
    expect(q).toEqual(expect.arrayContaining(["/", "/en", "/uses", "/en/uses"]));
  });
  it("quick：改到的頁一定在（路由前綴含底下的頁；/ 與 /en 只算本頁）", () => {
    const q = pickScanPaths(all, { mode: "quick", routes: ["/blog/post-07", "/tools/airport-distance", "/tools/tool-1"] });
    expect(q).toContain("/blog/post-07");
    expect(q).toContain("/tools/tool-1");
    expect(q.filter((p) => p.startsWith("/tools/airport-distance/"))).toHaveLength(20);
    expect(pickScanPaths(all, { mode: "quick", routes: ["/"] }).length).toBe(pickScanPaths(all, { mode: "quick", routes: [] }).length);
  });
});

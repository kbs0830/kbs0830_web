import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { pickScanPaths } from "../../e2e/sitemap-scan";

const require = createRequire(import.meta.url);
const { globToRegExp, loadMap, selectSpecs, listSpecs, listTools, scanScope } = require("./e2e-select.js") as typeof import("./e2e-select.js");
const { buildImporters } = require("./import-graph.js") as typeof import("./import-graph.js");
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
  it("scanFull／rules／scanImporters 提到的路徑都存在（2026-12-13 健檢：記了不存在的 src/app/layout.tsx、src/middleware.ts）", () => {
    const globs: string[] = [...map.scanFull, ...map.scanImporters, ...map.rules.flatMap((r: { match: string[] }) => r.match)];
    const missing = globs.filter((g) => {
      if (g.startsWith("**/") || g.startsWith("*")) return false; // 任意位置的萬用字元（副檔名、根目錄單檔類）不檢查
      // 沒有萬用字元＝一個確切的檔案；有的話至少要有「第一個萬用字元之前」的那層資料夾
      const i = g.search(/[*]/);
      const target = i < 0 ? g : g.slice(0, i).replace(/[^/]*$/, "");
      return !fs.existsSync(path.join(repo, target));
    });
    expect(missing).toEqual([]);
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
  it("只因 smoke 被挑到的 spec 帶精簡模式的環境變數；被規則挑到、改到 spec 本身就照完整跑（2026-12-13）", () => {
    const r = pick("src/features/totally-new/thing.ts");
    expect(r.env).toEqual({ E2E_A11Y_SMOKE: "1", E2E_I18N_SMOKE: "1", E2E_PRIVACY_SMOKE: "1" });
    // credentials 規則明列 privacy：privacy 完整跑，i18n、a11y 照舊精簡
    const c = pick("src/features/credentials/x.ts");
    expect(c.env.E2E_PRIVACY_SMOKE).toBeUndefined();
    expect(c.env.E2E_I18N_SMOKE).toBe("1");
    expect(pick("e2e/i18n.spec.ts").env.E2E_I18N_SMOKE).toBeUndefined();
    // 每個精簡模式的 spec 都要是 smoke 的一員（不是 smoke 的設了也不會生效）
    for (const s of Object.keys(map.smokeEnv)) expect(map.smoke).toContain(s);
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
    for (const f of ["src/app/globals.css", "src/app/ja/layout.tsx", "src/shared/ui/Modal.tsx", "src/shared/layout/NavBar.tsx", "src/shared/i18n/ui.ts", "pnpm-lock.yaml", "e2e/sitemap-scan.ts"]) {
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

describe("scanScope：改到元件 → 沿 import 加掃用到它的頁（2026-12-12 JaOutfitGuide 事故）", () => {
  const importers = buildImporters(repo);
  const JA_GUIDE = "src/features/japan-weather/components/JaOutfitGuide.tsx";
  const cities = ["tokyo", "osaka", "fukuoka", "sapporo"];
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1));
  const jaPages = cities.flatMap((c) => [`/ja/tools/${c}-weather`, ...months.map((m) => `/ja/tools/${c}-weather/${m}`)]);
  const unrelated = ["/", "/en", "/ja", "/tools/jpy", "/ja/tools/jpy", "/blog/foo"];

  it("頁數在上限內：展開成實際網址（=開頭＝只有那一頁）加進掃描，不升 full", () => {
    const r = scanScope([JA_GUIDE], map, { importers, sitemap: [...unrelated, ...jaPages] });
    expect(r.full).toBe(false);
    expect(r.routes).toEqual(expect.arrayContaining(["=/ja/tools/tokyo-weather", "=/ja/tools/tokyo-weather/7", "=/ja/tools/sapporo-weather/12"]));
    expect(r.routes.filter((x) => unrelated.includes(x.slice(1)))).toEqual([]);
    expect(r.affected).toHaveLength(1);
    expect(r.affected[0]).toMatchObject({ file: JA_GUIDE, pages: jaPages.length });
    expect(r.affected[0].routes).toEqual(expect.arrayContaining(["/ja/tools/tokyo-weather", "/ja/tools/tokyo-weather/[month]"]));
  });
  it("超過上限（150 頁）：總機改全站掃描；工人不加這些頁、記在 deferred", () => {
    // 日文 13 城 × （城市頁＋12 個月）＝169 頁：超過 150
    const all13 = ["tokyo", "osaka", "fukuoka", "sapporo", "kyoto", "nagoya", "sendai", "hiroshima", "kanazawa", "okinawa", "kagoshima", "kumamoto", "hakodate"];
    const sitemap = [...unrelated, ...all13.flatMap((c) => [`/ja/tools/${c}-weather`, ...months.map((m) => `/ja/tools/${c}-weather/${m}`)])];
    const m = scanScope([JA_GUIDE], map, { importers, sitemap });
    expect(m).toMatchObject({ full: true, capped: true });
    expect(m.affectedPages).toBeGreaterThan(150);
    expect(m.why).toContain("JaOutfitGuide.tsx");
    const w = scanScope([JA_GUIDE], map, { importers, sitemap, quick: true });
    expect(w).toMatchObject({ full: false, capped: true });
    expect(w.deferred).toContain("超過上限");
    expect(w.routes.filter((x) => x.startsWith("="))).toEqual([]);
  });
  it("沒有 sitemap：用路由前綴、以路由檔數估上限（JaOutfitGuide 用到 90 幾個路由檔 → full）", () => {
    const r = scanScope([JA_GUIDE], map, { importers, sitemap: null });
    expect(r).toMatchObject({ full: true, capped: true, affectedPages: null });
    expect(r.affected[0].pages).toBeNull();
  });
  it("只改 src/app 的頁：行為跟以前一樣（不多加頁）", () => {
    const f = ["src/app/(zh)/x/page.tsx"];
    const r = scanScope(f, map, { importers, sitemap: [...unrelated, ...jaPages] });
    expect(r).toMatchObject({ full: false, routes: ["/x"], affected: [], capped: false });
    expect(r.routes).toEqual(scanScope(f, map).routes);
  });
  it("shared 共用檔（scanFull）照舊全站", () => {
    expect(scanScope(["src/shared/ui/Modal.tsx"], map, { importers, sitemap: jaPages })).toMatchObject({ full: true, why: "src/shared/ui/Modal.tsx" });
    expect(scanScope(["src/shared/registry/next-steps.ts", JA_GUIDE], map, { importers, sitemap: jaPages }).full).toBe(true);
  });
  it("沒有人 import 的功能檔（單元測試、不存在的檔）不加頁", () => {
    expect(scanScope(["src/features/japan-weather/lib/outfit-guide-ja.test.ts", "src/features/foo/lib/foo.ts"], map, { importers, sitemap: jaPages })).toMatchObject({ full: false, routes: [], affected: [] });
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
  it("quick：=開頭＝只有那一頁，不含底下的頁", () => {
    const q = pickScanPaths(all, { mode: "quick", routes: ["=/tools/airport-distance/r5", "=/tools/airport-distance"] });
    expect(q).toContain("/tools/airport-distance/r5");
    expect(q.filter((p) => p.startsWith("/tools/airport-distance/"))).toHaveLength(4); // 抽樣 3 頁＋r5
  });
});

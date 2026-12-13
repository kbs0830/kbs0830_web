import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const d = require("./deploy-scope.js") as typeof import("./deploy-scope.js");
const g = require("./import-graph.js") as typeof import("./import-graph.js");

// 一個小網站：工具頁、文章、首頁區塊、共用格式化模組、public 的資料檔
const files: Record<string, string> = {
  "src/app/(zh)/page.tsx": 'import Hero from "@/features/home/components/Hero";',
  "src/app/en/page.tsx": 'import Hero from "@/features/home/components/Hero";',
  "src/features/home/components/Hero.tsx": "export default 1;",
  "src/app/(zh)/tools/jpy/page.tsx": 'import J from "@/features/jpy/components/Jpy";',
  "src/app/en/tools/jpy/page.tsx": 'import J from "@/features/jpy/components/Jpy";',
  "src/features/jpy/components/Jpy.tsx": 'import { f } from "@/shared/format";\nfetch("/data/jpy-history.json");',
  "src/app/(zh)/tools/radar/page.tsx": 'import { f } from "@/shared/format";',
  "src/shared/format.ts": "export const f = 1;",
  "src/app/(zh)/blog/[slug]/page.tsx": "export default 1;",
  "src/app/(zh)/blog/page.tsx": "export default 1;",
  "src/app/en/blog/[slug]/page.tsx": "export default 1;",
  "src/app/en/blog/page.tsx": "export default 1;",
};
const srcFiles = Object.keys(files);
const read = (f: string) => files[f] ?? "";
const importers = g.buildImporters("", { files: srcFiles, read });
const sitemap = ["/", "/en", "/tools/jpy", "/en/tools/jpy", "/tools/radar", "/blog", "/blog/a", "/blog/b", "/en/blog", "/en/blog/a", "/about"];
const map = { scanFull: ["src/app/globals.css", "src/app/(zh)/layout.tsx", "src/shared/layout/**", "package.json", "e2e/overflow-320.spec.ts"], scanImporters: [], scanAffectedMax: 150 };
const scope = (changed: string[], purpose: "overflow" | "indexnow" = "overflow", extra: Partial<Parameters<typeof d.deployScope>[1]> = {}) =>
  d.deployScope(changed, { purpose, map, importers, sitemap, srcFiles, read, ...extra });

describe("deployScope（部署後要處理哪些網址）", () => {
  it("功能元件：沿 import 找到用它的中英文頁，不含其他頁", () => {
    expect(scope(["src/features/jpy/components/Jpy.tsx"])).toMatchObject({ mode: "changed", paths: ["/tools/jpy", "/en/tools/jpy"] });
  });

  it("shared 裡不在 scanFull 的模組也沿 import 找（不是只看 features）", () => {
    expect(scope(["src/shared/format.ts"]).paths).toEqual(["/tools/jpy", "/en/tools/jpy", "/tools/radar"]);
  });

  it("首頁區塊只算 / 跟 /en，不把底下所有頁當成首頁的子頁", () => {
    expect(scope(["src/features/home/components/Hero.tsx"]).paths).toEqual(["/", "/en"]);
  });

  it("文章：那一篇的中英文頁＋文章列表", () => {
    expect(scope(["content/blog/a.mdx"]).paths).toEqual(["/blog", "/blog/a", "/en/blog", "/en/blog/a"]);
    expect(scope(["content/blog-en/a.mdx"]).paths).toEqual(["/blog", "/en/blog", "/en/blog/a"]);
  });

  it("public 的資料檔：找 src 裡寫到它網址的檔，再沿 import 找頁；沒人用就不算", () => {
    expect(scope(["public/data/jpy-history.json"]).paths).toEqual(["/tools/jpy", "/en/tools/jpy"]);
    expect(scope(["public/image/unused.png"]).mode).toBe("none");
  });

  it("改到全域 CSS、layout、共用版面、依賴 → full", () => {
    for (const f of ["src/app/globals.css", "src/app/(zh)/layout.tsx", "src/shared/layout/NavBar.tsx", "package.json"]) {
      expect(scope([f, "src/features/jpy/components/Jpy.tsx"])).toMatchObject({ mode: "full" });
    }
  });

  it("不套 test-server 的 150 頁上限（照實際影響的頁數）；有給 maxPages 才在超過時改 full", () => {
    expect(scope(["src/shared/format.ts"], "overflow", { map: { ...map, scanAffectedMax: 2 } }).paths).toHaveLength(3);
    expect(scope(["src/shared/format.ts"], "overflow", { maxPages: 2 }).mode).toBe("full");
  });

  it("找不到 sitemap → full；只改測試、API、草稿、文件 → none", () => {
    expect(scope(["src/features/jpy/components/Jpy.tsx"], "overflow", { sitemap: null }).mode).toBe("full");
    expect(scope(["src/features/jpy/lib/x.test.ts", "src/app/api/v1/route.ts", "content/drafts/x.mdx", "src/README.md"]).mode).toBe("none");
    expect(scope([]).mode).toBe("none");
  });

  it("indexnow：只改樣式、測試、依賴不算內容有變；overflow 照樣全掃", () => {
    const styleOnly = ["src/app/globals.css", "package.json", "pnpm-lock.yaml", "e2e/overflow-320.spec.ts"];
    expect(scope(styleOnly, "indexnow").mode).toBe("none");
    expect(scope(styleOnly, "overflow").mode).toBe("full");
    expect(scope([...styleOnly, "content/blog/b.mdx"], "indexnow").paths).toEqual(["/blog", "/blog/b", "/en/blog"]);
  });
});

describe("run（CLI）", () => {
  it("沒有上次部署的 commit → full", () => {
    expect(d.run({ repo: ".", from: undefined })).toMatchObject({ mode: "full" });
  });
  it("git diff 比不出來（commit 不存在）→ full", () => {
    expect(d.run({ repo: ".", from: "0000000000000000000000000000000000000000", to: "HEAD" })).toMatchObject({ mode: "full" });
  });
});

describe("pickScanPaths 的 routes 模式（overflow-check.ps1 部署後用）", () => {
  it("只掃列出來的頁，不加抽樣；`=/` 只有首頁", async () => {
    const { pickScanPaths } = await import("../../e2e/sitemap-scan");
    expect(pickScanPaths(sitemap, { mode: "routes", routes: ["=/", "=/tools/jpy", "/blog"] })).toEqual(["/", "/tools/jpy", "/blog", "/blog/a", "/blog/b"]);
    expect(pickScanPaths(sitemap, { mode: "routes", routes: [] })).toEqual([]);
  });
});

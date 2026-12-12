import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const g = require("./import-graph.js") as typeof import("./import-graph.js");
const repo = new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

describe("importSpecs（import 來源，型別 import 不算）", () => {
  it("一般、副作用、轉出、動態 import、require 都算；import type／export type 不算", () => {
    const code = [
      'import A from "@/a";',
      'import { b, type C } from "./b";',
      'import "./side.css";',
      'export * from "../c";',
      'export { d } from "./d";',
      "import {\n  e,\n  f,\n} from \"./ef\";",
      'const L = dynamic(() => import("@/lazy"));',
      'const r = require("./req.js");',
      'import type { T } from "@/types-only";',
      'export type { U } from "./types-u";',
      'const s = "not an import";',
    ].join("\n");
    expect(g.importSpecs(code)).toEqual(["@/a", "./b", "./side.css", "../c", "./d", "./ef", "@/lazy", "./req.js"]);
  });
});

describe("resolveSpec", () => {
  const exists = new Set(["src/features/x/components/A.tsx", "src/features/x/index.ts", "src/features/x/lib/b.ts", "src/features/x/data/d.json"]);
  it("@/ 別名、相對路徑、資料夾 index、.js 寫法指到 .ts、json；外部套件回 null", () => {
    expect(g.resolveSpec("src/app/(zh)/p/page.tsx", "@/features/x/components/A", exists)).toBe("src/features/x/components/A.tsx");
    expect(g.resolveSpec("src/features/x/components/A.tsx", "../lib/b", exists)).toBe("src/features/x/lib/b.ts");
    expect(g.resolveSpec("src/app/(zh)/p/page.tsx", "@/features/x", exists)).toBe("src/features/x/index.ts");
    expect(g.resolveSpec("src/features/x/components/A.tsx", "../lib/b.js", exists)).toBe("src/features/x/lib/b.ts");
    expect(g.resolveSpec("src/features/x/lib/b.ts", "../data/d.json", exists)).toBe("src/features/x/data/d.json");
    expect(g.resolveSpec("src/features/x/lib/b.ts", "react", exists)).toBeNull();
    expect(g.resolveSpec("src/features/x/lib/b.ts", "./nope", exists)).toBeNull();
  });
});

describe("routeOf／routeRegExp／expandRoutes", () => {
  it("路由群組 (zh) 不進網址；page＝只有自己，layout＝底下全部", () => {
    expect(g.routeOf("src/app/(zh)/tools/jpy/page.tsx")).toEqual({ route: "/tools/jpy", exact: true });
    expect(g.routeOf("src/app/ja/tools/tokyo-weather/[month]/page.tsx")).toEqual({ route: "/ja/tools/tokyo-weather/[month]", exact: true });
    expect(g.routeOf("src/app/(zh)/page.tsx")).toEqual({ route: "/", exact: true });
    expect(g.routeOf("src/app/en/blog/layout.tsx")).toEqual({ route: "/en/blog", exact: false });
  });
  it("動態參數照 sitemap 展開", () => {
    const sitemap = ["/", "/en", "/ja/tools/tokyo-weather", "/ja/tools/tokyo-weather/1", "/ja/tools/tokyo-weather/12", "/ja/tools/osaka-weather", "/en/blog", "/en/blog/a", "/blog/a"];
    expect(g.expandRoutes([{ route: "/ja/tools/tokyo-weather/[month]", exact: true }], sitemap)).toEqual(["/ja/tools/tokyo-weather/1", "/ja/tools/tokyo-weather/12"]);
    expect(g.expandRoutes([{ route: "/ja/tools/tokyo-weather", exact: true }], sitemap)).toEqual(["/ja/tools/tokyo-weather"]);
    expect(g.expandRoutes([{ route: "/", exact: true }], sitemap)).toEqual(["/"]);
    expect(g.expandRoutes([{ route: "/en/blog", exact: false }], sitemap)).toEqual(["/en/blog", "/en/blog/a"]);
    expect(g.expandRoutes([{ route: "/", exact: false }], sitemap)).toEqual(sitemap);
  });
  it("沒有 sitemap 的退路：截到第一個動態參數前", () => {
    expect(g.staticPrefix({ route: "/ja/tools/tokyo-weather/[month]" })).toBe("/ja/tools/tokyo-weather");
    expect(g.staticPrefix({ route: "/blog/[slug]" })).toBe("/blog");
  });
});

describe("buildImporters＋routeFilesFor（假的檔案樹）", () => {
  const src: Record<string, string> = {
    "src/features/x/components/Leaf.tsx": "export const Leaf = () => null;",
    "src/features/x/components/Wrap.tsx": 'import { Leaf } from "./Leaf";\nexport default function Wrap() { return Leaf; }',
    "src/features/x/components/Leaf.test.tsx": 'import { Leaf } from "./Leaf";',
    "src/features/x/lib/types.ts": "export type T = 1;",
    "src/features/y/Other.tsx": 'import type { T } from "@/features/x/lib/types";',
    "src/app/(zh)/tools/x/page.tsx": 'import Wrap from "@/features/x/components/Wrap";',
    "src/app/ja/tools/x/[month]/page.tsx": 'import Wrap from "@/features/x/components/Wrap";',
    "src/app/(zh)/tools/x/opengraph-image.tsx": 'import { Leaf } from "@/features/x/components/Leaf";',
    "src/app/api/x/route.ts": 'import { Leaf } from "@/features/x/components/Leaf";',
    "src/app/(zh)/tools/x/not-found.tsx": 'import { Leaf } from "@/features/x/components/Leaf";',
  };
  const importers = g.buildImporters("", { files: Object.keys(src), read: (f) => src[f] });
  it("沿 import 往上找到 page；測試檔、API、opengraph-image、not-found 不算頁", () => {
    expect(g.routeFilesFor("src/features/x/components/Leaf.tsx", importers)).toEqual(["src/app/(zh)/tools/x/page.tsx", "src/app/ja/tools/x/[month]/page.tsx"]);
  });
  it("只有型別 import 的檔不算被用到", () => {
    expect(g.routeFilesFor("src/features/x/lib/types.ts", importers)).toEqual([]);
  });
});

describe("真的 repo：JaOutfitGuide.tsx → 日文城市天氣頁", () => {
  it("對應到 /ja/tools/<city>-weather 與每月頁", () => {
    const importers = g.buildImporters(repo);
    const routes = g.routeFilesFor("src/features/japan-weather/components/JaOutfitGuide.tsx", importers).map((f) => g.routeOf(f).route);
    expect(routes).toEqual(expect.arrayContaining(["/ja/tools/tokyo-weather", "/ja/tools/tokyo-weather/[month]", "/ja/tools/fukuoka-weather", "/ja/tools/sapporo-weather/[month]"]));
    expect(routes.filter((r) => /^\/ja\/tools\/[a-z]+-weather$/.test(r)).length).toBeGreaterThanOrEqual(13);
  });
});

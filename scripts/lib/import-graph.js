// 「改到的元件 → 用到它的頁」（2026-12-12，e2e 全站掃描的範圍用；scanScope 在 e2e-select.js）。
// 事故：第五批改了 src/features/japan-weather/components/JaOutfitGuide.tsx（日文城市天氣頁＋每月頁用），合併模式的全站掃描只掃「抽樣＋改到的路由檔」，
//   功能元件對不到路由 → color-contrast 違規帶上線，下一批全站掃描才發現（a11y-sitemap 一頁有違規會重掃 10 次，4 個 shard 都 15 分鐘逾時）。
// 做法：掃 src/ 每個檔的 import（簡單正則：`@/…`、相對路徑；`import type` 不算，因為不影響畫面），建反向圖；
//   從改到的檔往回找 import 它的檔，直到 src/app 底下的 page／layout／template，再把路由轉成 sitemap 實際網址（動態參數照 sitemap 展開）。
//   檔案層級、寧可多不可少：A 只用到 B 檔裡的另一個 export 也算（barrel index.ts 也照走；功能之間本來就不該 import index.ts）。
// 純 Node、CommonJS（scripts/**/*.js 一律 CommonJS）；單元測試 import-graph.test.ts。
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const SRC_EXT = [".ts", ".tsx", ".js", ".jsx", ".mjs"];
const TRY_EXT = ["", ...SRC_EXT, ".json"];
// 會在正常頁面上畫出來的路由檔：page 只算自己那個網址，layout／template 算底下全部。
// not-found／error／loading／route.ts／opengraph-image 這類不會出現在 sitemap 掃描的畫面上，走到就停（不加頁）
const ROUTE_KIND = /^(page|layout|template)\.(?:tsx?|jsx?|mjs)$/;
const SKIP_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/; // 單元測試會 import 元件，但它不是頁面：不進圖

// import X from "y"／import { a } from "y"／import "y"／export * from "y"／export { a } from "y"／import("y")／require("y")
// 第 1 組有值＝`import type`／`export type`（只有型別，不影響畫面）
const IMPORT_RE = /(?:^|[^.\w$])(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?["']([^"'\n]+)["']|(?:^|[^.\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*\)/g;

/** 檔案內容裡的 import 來源字串（型別 import 不算） */
function importSpecs(code) {
  const out = [];
  for (const m of code.matchAll(IMPORT_RE)) {
    if (m[1]) continue;
    out.push(m[2] ?? m[3]);
  }
  return out;
}

/** src/ 底下全部檔案（相對 repo、正斜線） */
function listSrcFiles(repo) {
  const out = [];
  const walk = (rel) => {
    for (const d of fs.readdirSync(path.join(repo, rel), { withFileTypes: true })) {
      const r = `${rel}/${d.name}`;
      if (d.isDirectory()) { if (d.name !== "node_modules") walk(r); } else out.push(r);
    }
  };
  walk("src");
  return out;
}

/** import 來源 → repo 裡的檔案；外部套件、找不到的回 null */
function resolveSpec(from, spec, exists) {
  let base;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith("./") || spec.startsWith("../")) base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  else return null;
  for (const ext of TRY_EXT) if (exists.has(base + ext)) return base + ext;
  for (const ext of SRC_EXT) if (exists.has(`${base}/index${ext}`)) return `${base}/index${ext}`;
  // TS 的 ESM 寫法：import "./x.js" 實際檔案是 x.ts
  const js = /\.(?:js|jsx|mjs)$/.exec(base);
  if (js) for (const ext of SRC_EXT) if (exists.has(base.slice(0, -js[0].length) + ext)) return base.slice(0, -js[0].length) + ext;
  return null;
}

/**
 * 反向 import 圖：被 import 的檔 → import 它的檔（Set）
 * @param {string} repo
 * @param {{ files?: string[], read?: (rel: string) => string }} [opts] 測試用：自己給檔案清單與內容
 */
function buildImporters(repo, opts = {}) {
  const files = opts.files ?? listSrcFiles(repo);
  const read = opts.read ?? ((rel) => fs.readFileSync(path.join(repo, rel), "utf8"));
  const exists = new Set(files);
  const importers = new Map();
  for (const f of files) {
    if (!SRC_EXT.some((e) => f.endsWith(e)) || SKIP_FILE.test(f)) continue;
    for (const spec of importSpecs(read(f))) {
      const to = resolveSpec(f, spec, exists);
      if (!to || to === f) continue;
      if (!importers.has(to)) importers.set(to, new Set());
      importers.get(to).add(f);
    }
  }
  return importers;
}

const isRouteFile = (f) => f.startsWith("src/app/") && !f.startsWith("src/app/api/") && ROUTE_KIND.test(path.posix.basename(f));

/** 從改到的檔往回找，回傳最後用到它的路由檔（page／layout／template），排序過 */
function routeFilesFor(file, importers) {
  const seen = new Set([file]);
  const queue = [file];
  const routes = new Set();
  if (isRouteFile(file)) routes.add(file);
  while (queue.length) {
    const cur = queue.shift();
    for (const imp of importers.get(cur) ?? []) {
      if (seen.has(imp)) continue;
      seen.add(imp);
      if (isRouteFile(imp)) routes.add(imp);
      else if (!imp.startsWith("src/app/api/")) queue.push(imp); // API 不畫頁面；其他（含 src/app 裡的共置元件）繼續往上找
    }
  }
  return [...routes].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * 路由檔 → 網址樣式：src/app/ja/tools/tokyo-weather/[month]/page.tsx → { route: "/ja/tools/tokyo-weather/[month]", exact: true }
 * 路由群組 (zh)、平行路由 @slot 不進網址；page＝只有這個網址，layout／template＝它底下全部
 */
function routeOf(file) {
  const segs = file.slice("src/app/".length).split("/");
  const name = segs.pop();
  const kept = segs.filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith("@"));
  return { route: `/${kept.join("/")}`, exact: name.startsWith("page.") };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 網址樣式 → RegExp（比對去掉結尾 / 的路徑，首頁＝空字串） */
function routeRegExp({ route, exact }) {
  let re = "";
  for (const seg of route.split("/").filter(Boolean)) {
    if (/^\[\[\.\.\..+\]\]$/.test(seg)) re += "(?:/.+)?";
    else if (/^\[\.\.\..+\]$/.test(seg)) re += "/.+";
    else if (/^\[.+\]$/.test(seg)) re += "/[^/]+";
    else re += `/${escapeRe(seg)}`;
  }
  return new RegExp(`^${re}${exact ? "" : "(?:/.*)?"}$`);
}

const norm = (p) => (p === "/" ? "" : p.replace(/\/+$/, ""));

/** sitemap 路徑裡符合這些路由的（原樣回傳，排序跟 sitemap 一樣） */
function expandRoutes(routes, sitemap) {
  const res = routes.map(routeRegExp);
  return sitemap.filter((p) => res.some((r) => r.test(norm(p))));
}

/** 沒有 sitemap 時的退路：網址樣式截到第一個動態參數前，當前綴用（跟 scanScope 處理 src/app 的方式一樣） */
function staticPrefix({ route }) {
  const segs = route.split("/").filter(Boolean);
  const stop = segs.findIndex((s) => s.startsWith("["));
  return `/${(stop < 0 ? segs : segs.slice(0, stop)).join("/")}`;
}

const sitemapBodies = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\.next(?:-|$)/.test(d.name))
      .map((d) => path.join(dir, d.name, "server", "app", "sitemap.xml.body"))
      .filter((f) => fs.existsSync(f));
  } catch {
    return [];
  }
};

/**
 * 最新一份 build 出來的 sitemap（不連網路）：這個資料夾的 .next-test-<port>（測試站自己的 build，含這批新加的頁）、
 * 往上幾層找正式站的 .live/.next-a|b（worktree 在 <正式站>/.claude/worktrees/<名字>）。挑修改時間最新的；都沒有回 null
 * @returns {{ paths: string[], source: string } | null}
 */
function loadSitemapPaths(repo) {
  const cands = [...sitemapBodies(repo)];
  let dir = path.resolve(repo);
  for (let i = 0; i < 6; i++) {
    cands.push(...sitemapBodies(path.join(dir, ".live")));
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  const best = cands.map((f) => ({ f, t: fs.statSync(f).mtimeMs })).toSorted((a, b) => b.t - a.t)[0];
  if (!best) return null;
  const xml = fs.readFileSync(best.f, "utf8");
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname.replace(/(.)\/+$/, "$1"));
  return { paths, source: best.f };
}

module.exports = { importSpecs, resolveSpec, buildImporters, routeFilesFor, routeOf, routeRegExp, expandRoutes, staticPrefix, loadSitemapPaths, isRouteFile };

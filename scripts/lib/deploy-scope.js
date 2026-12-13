// 部署後的背景工作「這次要處理哪些網址」（2026-12-13 健康檢查 §4.2(2)、§6.7：12 天部署 100 次，每次都送 IndexNow 全部 1,255 個網址、
// 跑 8～10 分鐘 320px 溢出檢查，跟工人的 build／E2E 搶 CPU）。deploy.ps1 的 Submit-IndexNow 跟 overflow-check.ps1 共用。
//
// 輸入：上次部署的 commit（from）、這次的 commit（to）。輸出 mode：
//   - full：每一頁都處理。判斷規則（任何一條成立就是 full）：
//       1. 沒有 from、git diff 比不出來（commit 不存在、force push 後找不到）、找不到 build 出來的 sitemap
//       2. 改到 e2e-map.json 的 scanFull（全域 CSS、各語言 layout、_shell、shared/layout、shared/ui、shared/i18n、shared/site、
//          shared/registry、next.config.ts、proxy.ts、依賴…）——跟 test-server 的全站掃描同一份清單，不另外維護
//     （test-server 的「影響超過 scanAffectedMax 150 頁就全掃」這裡不用：部署後沒有抽樣，照實際影響的頁數掃一定不會比全掃多）
//   - changed：只處理 paths（sitemap 裡的實際路徑）。對法：
//       src/app 的路由檔→它的網址；src 其他檔→沿 import 往回找用到它的 page／layout（scripts/lib/import-graph.js，所有 src 檔都走，不只 features）；
//       content/blog/<slug>.mdx、content/blog-en/<slug>.mdx → /blog/<slug>、/en/blog/<slug>＋文章列表 /blog、/en/blog；
//       public/<路徑> → 在 src 裡找有寫這個路徑的檔，當成那些檔有改（找不到就不算）
//   - none：有 diff，但沒有一頁受影響（只改 scripts、文件、測試、API、草稿…）
// purpose：
//   - overflow（320px 溢出檢查）：照上面
//   - indexnow（通知搜尋引擎「內容有變」）：先拿掉不會改到頁面「內容」的檔：*.css、e2e/**、playwright.config.ts、package.json、pnpm-lock.yaml
//     （只改樣式或升套件，頁面文字沒變，不用叫 Bing 重爬 1,255 頁）
//
// CLI（deploy.ps1／overflow-check.ps1 呼叫；乾跑也用這個，不會送任何東西）：
//   node scripts/lib/deploy-scope.js --from <sha> --to <sha> --purpose overflow|indexnow [--repo <資料夾>]
//   印一行 JSON：{ mode, reason, paths, files, from, to, sitemap }。--repo 要是「已經 checkout 到 to」的資料夾（部署時是 .live），
//   import 圖跟 sitemap（loadSitemapPaths：資料夾裡最新的 .next-*/server/app/sitemap.xml.body）都從那裡讀
// 純 Node、CommonJS；單元測試 deploy-scope.test.ts
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { buildImporters, loadSitemapPaths } = require("./import-graph.js");
const { loadMap, scanScope } = require("./e2e-select.js");

// 會影響網站畫面的檔案範圍（其他像 scripts/、docs/、.github/ 一律不看）
const DIFF_PATHS = ["src", "content", "public", "next.config.ts", "package.json", "pnpm-lock.yaml", "e2e", "playwright.config.ts"];
const SKIP_ALWAYS = [/\.(?:test|spec)\.[cm]?[jt]sx?$/, /^content\/drafts\//, /^src\/app\/api\//, /\.md$/];
const SKIP_INDEXNOW = [/\.css$/, /^e2e\//, /^playwright\.config\.ts$/, /^package\.json$/, /^pnpm-lock\.yaml$/];
const EXACT_ROUTES = new Set(["/", "/en"]); // 跟 e2e/sitemap-scan.ts 的 hitRoute 一樣：首頁只算那一頁本身

/** scanScope 回傳的路由（`=/x` 一頁、`/x` 前綴）展開成 sitemap 實際路徑 */
function expandScanRoutes(routes, sitemap) {
  const hitRoute = (p, r) => (r.startsWith("=") ? p === r.slice(1) : p === r || (!EXACT_ROUTES.has(r) && p.startsWith(`${r}/`)));
  return sitemap.filter((p) => routes.some((r) => hitRoute(p, r)));
}

/** public/ 底下的檔 → src 裡有寫到它網址路徑的檔（例 public/data/foo.json → 寫了 "/data/foo.json" 的元件） */
function publicUsers(file, srcFiles, read) {
  const url = file.slice("public".length); // "/data/foo.json"
  if (url.length < 4) return [];
  return srcFiles.filter((f) => /\.[cm]?[jt]sx?$/.test(f) && !SKIP_ALWAYS[0].test(f) && read(f).includes(url));
}

/**
 * @param {string[]} files git diff 出來的檔名（repo 相對）
 * @param {{ purpose?: "overflow"|"indexnow", map?: any, importers?: Map<string, Set<string>>, sitemap?: string[]|null,
 *           srcFiles?: string[], read?: (rel: string) => string, maxPages?: number }} opts
 * @returns {{ mode: "full"|"changed"|"none", reason: string, paths: string[], files: string[] }}
 */
function deployScope(files, opts = {}) {
  const { purpose = "overflow", importers, sitemap, srcFiles = [], read = () => "" } = opts;
  const map = opts.map ?? loadMap();
  const skips = purpose === "indexnow" ? [...SKIP_ALWAYS, ...SKIP_INDEXNOW] : SKIP_ALWAYS;
  const kept = files.map((f) => f.replaceAll("\\", "/")).filter((f) => !skips.some((r) => r.test(f)));
  if (kept.length === 0) return { mode: "none", reason: "這次沒有改到會影響頁面的檔案", paths: [], files: [] };
  if (!sitemap) return { mode: "full", reason: "找不到 build 出來的 sitemap，不知道有哪些頁", paths: [], files: kept };

  // public 的檔換成「用到它的 src 檔」，再一起走 import 圖
  const expanded = new Set();
  for (const f of kept) {
    if (f.startsWith("public/")) for (const u of publicUsers(f, srcFiles, read)) expanded.add(u);
    else expanded.add(f);
  }
  // 所有 src 檔都沿 import 找頁（test-server 只對 features／tool-kit 這樣做，其他靠抽樣；部署後沒有抽樣，所以全部都要）
  const scan = scanScope([...expanded], { ...map, scanImporters: ["src/**"], scanAffectedMax: opts.maxPages ?? Number.POSITIVE_INFINITY }, { quick: false, importers, sitemap });
  if (scan.full) return { mode: "full", reason: `改到 ${scan.why}`, paths: [], files: kept };

  const routes = [...scan.routes];
  for (const f of expanded) {
    if (/^content\/blog(?:-en)?\/.+\.mdx$/.test(f)) routes.push("=/blog", "=/en/blog");
    const m = /^content\/blog-en\/(.+?)\.mdx$/.exec(f);
    if (m) routes.push(`/en/blog/${m[1]}`);
    if (f === "content/related.json") routes.push("/blog", "/en/blog");
  }
  const paths = expandScanRoutes(routes, sitemap);
  if (paths.length === 0) return { mode: "none", reason: `改到 ${kept.length} 個檔，沒有一頁用到`, paths: [], files: kept };
  return { mode: "changed", reason: `改到 ${kept.length} 個檔，影響 ${paths.length} 頁`, paths, files: kept };
}

function listFiles(repo, rel) {
  const out = [];
  for (const d of fs.readdirSync(path.join(repo, rel), { withFileTypes: true })) {
    const r = `${rel}/${d.name}`;
    if (d.isDirectory()) { if (d.name !== "node_modules") out.push(...listFiles(repo, r)); } else out.push(r);
  }
  return out;
}

function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/** CLI 本體：讀 git diff、import 圖、sitemap，回傳 deployScope 的結果（加上 from／to／sitemap 來源） */
function run({ repo, from, to = "HEAD", purpose = "overflow" }) {
  const base = { from: from ?? "", to, purpose };
  if (!from) return { ...base, mode: "full", reason: "沒有上次部署的 commit（第一次）", paths: [], files: [] };
  let files;
  try {
    files = git(repo, ["diff", "--name-only", `${from}`, `${to}`, "--", ...DIFF_PATHS]).split(/\r?\n/).filter(Boolean);
  } catch (e) {
    return { ...base, mode: "full", reason: `git diff 比不出來（${String(e.message).split("\n")[0]}）`, paths: [], files: [] };
  }
  const sm = loadSitemapPaths(repo);
  const srcFiles = listFiles(repo, "src");
  const cache = new Map();
  const read = (rel) => { if (!cache.has(rel)) cache.set(rel, fs.readFileSync(path.join(repo, rel), "utf8")); return cache.get(rel); };
  const importers = buildImporters(repo, { files: srcFiles, read });
  return { ...base, sitemap: sm?.source ?? null, ...deployScope(files, { purpose, importers, sitemap: sm?.paths ?? null, srcFiles, read }) };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  let out;
  try {
    out = run({ repo: path.resolve(opt("repo") ?? process.cwd()), from: opt("from") || undefined, to: opt("to") || "HEAD", purpose: opt("purpose") ?? "overflow" });
  } catch (e) {
    out = { mode: "full", reason: `計算範圍失敗（${String(e.message).split("\n")[0]}）`, paths: [], files: [] };
  }
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

module.exports = { deployScope, expandScanRoutes, publicUsers, run };

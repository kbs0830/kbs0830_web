// 從已經 build 好的 Next 輸出抽出「備援用的靜態資料夾」（要上傳到 Cloudflare Pages 的那份）。
// 只讀 build 輸出，不碰正式站、不 build、不上傳。用法（在 worktree／正式站資料夾都行）：
//   node scripts/failover/build-bundle.mjs --slot <build 目錄，例 .live/.next-a> --out <輸出資料夾> [--public public] [--shells] [--measure]
//   --measure：只量不寫（列出數量、大小、超過限制的檔案）
//   --shells：連「串流頁的靜態外殼」（PARTIALLY_STATIC、有 postponed）也放進去。預設不放：外殼裡的即時資料區塊在備援時會永遠停在載入中
// 放進去的：
//   - 完整靜態頁（prerender-manifest 的 page、.meta 沒有 postponed）：○ 靜態頁與 ● 預先產生的動態路由
//   - <slot>/static → _next/static（頁面引用的 JS／CSS／字型；跟 HTML 同一版）
//   - public/ 全部（超過 Pages 單檔 25 MiB 的跳過，例如 FoodLens 的 yolox_s.onnx 35 MB）
//   - 404.html（Next 的 _not-found；Pages 沒有 404.html 會當 SPA、對不存在的網址回 200＋首頁）、failover-miss.html、_headers、failover-manifest.json
// 不放：/admin、/api、/go、/mcp、/login 與所有 ƒ 即時頁（它們本來就不在 prerender-manifest 的 page 裡，或有 postponed）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const PAGES_MAX_FILE = 25 * 1024 * 1024; // Cloudflare Pages 單檔上限
const PAGES_MAX_FILES = 20_000; // 免費方案每個部署的檔案數上限
const EXCLUDED = ["/admin", "/login", "/api", "/go", "/mcp", "/_global-error", "/_not-found"];

export function isExcludedRoute(route) {
  return EXCLUDED.some((p) => route === p || route.startsWith(p + "/"));
}

/** 路由 → bundle 裡的檔名（Pages 的 pretty URL：/blog/x 對應 blog/x.html，/ 對應 index.html） */
export function routeToFile(route) {
  return route === "/" ? "index.html" : route.slice(1) + ".html";
}

function walkSize(dir) {
  let n = 0;
  let bytes = 0;
  const big = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      const r = walkSize(p);
      n += r.n;
      bytes += r.bytes;
      big.push(...r.big);
    } else {
      const s = fs.statSync(p).size;
      n++;
      bytes += s;
      if (s > PAGES_MAX_FILE) big.push(p);
    }
  }
  return { n, bytes, big };
}

/** 決定要放哪些頁面。回傳 { complete: [route], shells: [route], missing: [route] } */
export function selectRoutes(slot, { shells = false } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(slot, "prerender-manifest.json"), "utf8"));
  const appDir = path.join(slot, "server", "app");
  const out = { complete: [], shells: [], missing: [], files: [] };
  for (const [route, info] of Object.entries(manifest.routes)) {
    if (isExcludedRoute(route)) continue;
    // 靜態的 route handler（favicon.ico、robots.txt、sitemap.xml、feed、llms.txt、manifest、小圖示）。
    // 不放 OG 圖（opengraph-image-*）跟 /md/ 的 Markdown 版：爬蟲用的，離線一小時沒影響，放了只是多幾百個檔案
    if (info.routeType === "route") {
      if (/opengraph-image|^\/md(\/|$)/.test(route)) continue;
      const body = path.join(appDir, route.slice(1)) + ".body";
      if (fs.existsSync(body)) out.files.push({ route, body, type: (info.initialHeaders?.["content-type"] ?? "").split(";")[0] });
      continue;
    }
    if (info.routeType !== "page") continue;
    const base = path.join(appDir, route === "/" ? "index" : route.slice(1));
    if (!fs.existsSync(base + ".html")) {
      out.missing.push(route);
      continue;
    }
    let postponed = false;
    try {
      postponed = Boolean(JSON.parse(fs.readFileSync(base + ".meta", "utf8")).postponed);
    } catch {}
    if (!postponed) out.complete.push(route);
    else if (shells) out.shells.push(route);
  }
  return out;
}

export function buildBundle({ slot, out, publicDir = "public", shells = false, measureOnly = false }) {
  const appDir = path.join(slot, "server", "app");
  const sel = selectRoutes(slot, { shells });
  const routes = [...sel.complete, ...sel.shells];
  let htmlBytes = 0;
  const overLimit = [];

  if (!measureOnly) {
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
  }
  for (const route of routes) {
    const src = path.join(appDir, route === "/" ? "index" : route.slice(1)) + ".html";
    const size = fs.statSync(src).size;
    htmlBytes += size;
    if (size > PAGES_MAX_FILE) overLimit.push(route);
    if (!measureOnly) {
      const dest = path.join(out, routeToFile(route));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }

  const headerLines = [];
  for (const f of sel.files) {
    if (!measureOnly) {
      const dest = path.join(out, f.route.slice(1));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(f.body, dest);
    }
    // 沒有副檔名的（/icon/192、/apple-icon）要明講 Content-Type，不然 Pages 回 octet-stream
    if (f.type && !/\.[a-z0-9]+$/i.test(f.route)) headerLines.push(f.route, `  Content-Type: ${f.type}`);
  }

  const stat = walkSize(path.join(slot, "static"));
  const pub = walkSize(publicDir);
  let skippedPublic = pub.big;
  if (!measureOnly) {
    fs.cpSync(path.join(slot, "static"), path.join(out, "_next", "static"), { recursive: true });
    fs.cpSync(publicDir, out, {
      recursive: true,
      filter: (src) => !(fs.statSync(src).isFile() && fs.statSync(src).size > PAGES_MAX_FILE),
    });
    // 404.html：Next 的 not-found 頁（沒有它 Pages 會當 SPA，不存在的網址回 200＋首頁）
    const nf = path.join(appDir, "_not-found.html");
    if (fs.existsSync(nf)) fs.copyFileSync(nf, path.join(out, "404.html"));
    fs.copyFileSync(path.join(here, "failover-miss.html"), path.join(out, "failover-miss.html"));
    fs.writeFileSync(
      path.join(out, "_headers"),
      ["/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable", "/*.html", "  Cache-Control: no-store", ""].join("\n"),
    );
  }

  let commit = "";
  try {
    commit = fs.readFileSync(path.join(slot, "kbs-commit.txt"), "utf8").trim();
  } catch {}
  const publicKept = pub.n - skippedPublic.length;
  const totalFiles = routes.length + sel.files.length + stat.n + publicKept + 4; // 4＝404.html、failover-miss.html、_headers、failover-manifest.json
  const report = {
    commit,
    completePages: sel.complete.length,
    shellPages: sel.shells.length,
    missingHtml: sel.missing.length,
    staticRouteFiles: sel.files.length,
    htmlBytes,
    staticFiles: stat.n,
    staticBytes: stat.bytes,
    publicFiles: publicKept,
    publicBytes: pub.bytes - skippedPublic.reduce((a, f) => a + fs.statSync(f).size, 0),
    skippedPublicOver25MiB: skippedPublic.map((f) => path.relative(publicDir, f).replaceAll("\\", "/")),
    htmlOverLimit: overLimit,
    totalFiles,
    withinFileCount: totalFiles < PAGES_MAX_FILES,
    builtAt: new Date().toISOString(),
  };
  if (!measureOnly) fs.writeFileSync(path.join(out, "failover-manifest.json"), JSON.stringify(report, null, 2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const get = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const slot = get("--slot");
  const measureOnly = args.includes("--measure");
  const out = get("--out");
  if (!slot || (!out && !measureOnly)) {
    console.error("用法：node scripts/failover/build-bundle.mjs --slot <build 目錄> --out <輸出資料夾> [--public public] [--shells] [--measure]");
    process.exit(2);
  }
  const r = buildBundle({ slot, out, publicDir: get("--public", "public"), shells: args.includes("--shells"), measureOnly });
  console.log(JSON.stringify(r, null, 2));
  if (r.htmlOverLimit.length || !r.withinFileCount) process.exit(1);
}

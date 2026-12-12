// `node scripts/test-server.js e2e --changed` 的挑選邏輯（2026-12-02）：依改到的檔案，從 scripts/lib/e2e-map.json 挑出要跑的 spec。
// 對照規則在 JSON（改規則不用動這支）；這裡只有「glob 比對、第一條符合的規則、同名 spec 的慣例（conventionSpec）、合併 smoke」。純函式，單元測試 e2e-select.test.ts。
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { routeFilesFor, routeOf, expandRoutes, staticPrefix } = require("./import-graph.js");

const MAP_FILE = path.join(__dirname, "e2e-map.json");

/** glob → RegExp：`**` 跨資料夾、`*` 不跨、`?` 一個字；括號、點等一律當字面文字 */
function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*";
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

const compile = (globs) => globs.map(globToRegExp);
const hit = (res, file) => res.some((r) => r.test(file));

/**
 * 慣例（2026-12-07 工具頁登記檔整併）：改到某個工具底下的檔案、而且有同名的 e2e/<名字>.spec.ts，就加跑那支——新工具不用再到 e2e-map.json 加規則。
 * 跟 rules 是聯集（規則照舊第一條符合的算），rules 只需要寫「同名之外還要多跑什麼」。
 * - src/app/{(zh),en,ja}/tools/<名字>/**
 * - src/features/<名字>/**：<名字> 也要是一個工具目錄（tools），免得 src/features/home 這種非工具的功能撞到同名 spec
 *   （2026-12-09 模組化後功能名＝工具網址 slug；以前是 src/components/<名字>、src/lib/<名字>）
 * 沒給 available（不知道哪些 spec 存在）就不套慣例。
 */
function conventionSpec(file, avail, toolSet) {
  if (!avail) return null;
  const app = /^src\/app\/(?:\(zh\)|en|ja)\/tools\/([^/]+)\//.exec(file);
  if (app) return avail.has(app[1]) ? app[1] : null;
  const lib = /^src\/features\/([^/]+)\//.exec(file);
  return lib && toolSet.has(lib[1]) && avail.has(lib[1]) ? lib[1] : null;
}

/** src/app/(zh)/tools 底下的工具目錄名（慣例比對用） */
function listTools(repo) {
  const dir = path.join(repo, "src", "app", "(zh)", "tools");
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function loadMap(file = MAP_FILE) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * @param {string[]} files 改到的檔案（相對 repo 根目錄、正斜線）
 * @param {object} map e2e-map.json 的內容
 * @param {string[]} [available] 實際存在的 spec 名稱（不含 .spec.ts）；有給就會濾掉不存在的
 * @param {string[]} [tools] src/app/(zh)/tools 底下的工具目錄名（listTools）；慣例比對 src/features/<名字> 時只認這些名字
 * @returns {{ specs: string[], all: boolean, ignored: string[], reasons: Record<string,string[]>, env: Record<string,string> }}
 *   deferAll（工人模式）：規則要求「整套」時不回 all，只回挑得到的 spec＋smoke，並設 deferredAll=true（整套留給總機 --merge 跑）
 *   env：只因為「固定 smoke」才被挑到的 spec，可以用精簡模式跑（map.smokeEnv，例：a11y 只掃兩頁）；被別的規則挑到就照完整跑
 */
function selectSpecs(files, map, available, tools, { deferAll = false } = {}) {
  const ignore = compile(map.ignore ?? []);
  const rules = (map.rules ?? []).map((r) => ({ ...r, res: compile(r.match) }));
  const picked = new Set();
  const reasons = {};
  const ignored = [];
  let all = false;
  let needSmoke = false;
  const add = (name, why) => {
    picked.add(name);
    (reasons[name] ??= []).push(why);
  };

  const avail = available ? new Set(available) : null;
  const toolSet = new Set(tools ?? []);
  for (const raw of files) {
    const file = raw.replaceAll("\\", "/");
    if (hit(ignore, file)) { ignored.push(file); continue; }
    const conv = conventionSpec(file, avail, toolSet);
    if (conv) { add(conv, `${file}（慣例：e2e/${conv}.spec.ts）`); needSmoke = true; }
    const rule = rules.find((r) => hit(r.res, file));
    if (!rule) { needSmoke = true; continue; } // 規則沒涵蓋到的：保守跑 smoke
    if (rule.all) all = true;
    if (rule.self) {
      const m = /^e2e\/(.+)\.spec\.ts$/.exec(file);
      if (m) add(m[1], `${file} 本身`);
    }
    for (const s of rule.specs ?? []) add(s, file);
    for (const g of rule.groups ?? []) {
      for (const s of map.groups?.[g] ?? []) add(s, `${file}（${g} 組）`);
    }
    if (rule.smoke || rule.groups || rule.specs) needSmoke = true;
  }

  // 有任何非文件的改動就加固定的 smoke；只有文件（或什麼都沒改）就一個都不跑
  if (needSmoke || all) for (const s of map.smoke ?? []) add(s, "smoke");

  const deferredAll = deferAll && all;
  if (deferredAll) all = false;
  let specs = [...picked].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (available) {
    const set = new Set(available);
    specs = specs.filter((s) => set.has(s));
  }
  const env = {};
  if (!all) {
    for (const s of specs) {
      if (reasons[s].every((r) => r === "smoke")) Object.assign(env, map.smokeEnv?.[s]);
    }
  }
  return { specs, all, deferredAll, ignored, reasons, env };
}

function listSpecs(repo) {
  return fs.readdirSync(path.join(repo, "e2e")).filter((f) => f.endsWith(".spec.ts")).map((f) => f.slice(0, -".spec.ts".length)).toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

const git = (repo, args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 }).split(/\r?\n/).filter(Boolean);

/** 改到的檔案：跟 origin/main 分岔之後的 commit＋還沒 commit 的改動＋新檔案（沒有 origin/main 就退回 main、再退回 HEAD~1） */
function changedFiles(repo, base) {
  let ref = base;
  if (!ref) {
    for (const cand of ["origin/main", "main"]) {
      try { git(repo, ["rev-parse", "--verify", "--quiet", cand]); ref = cand; break; } catch { /* 試下一個 */ }
    }
  }
  const out = new Set();
  if (ref) for (const f of git(repo, ["diff", "--name-only", `${ref}...HEAD`])) out.add(f);
  for (const f of git(repo, ["diff", "--name-only", "HEAD"])) out.add(f);
  for (const f of git(repo, ["ls-files", "--others", "--exclude-standard"])) out.add(f);
  return [...out].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * 掃整份 sitemap 的三支 spec（csp、a11y-sitemap、overflow-320）這次要掃多少（2026-12-02，細節在 e2e/sitemap-scan.ts）：
 * - full：改到會影響每一頁的東西（全域樣式、layout、共用元件、i18n、依賴…，清單在 e2e-map.json 的 scanFull）→ 每頁都掃
 * - quick 選項（工人模式）：永遠不升成 full，改在 deferred 回報「本來會全掃的檔案」，由總機合併後 --merge 跑
 * - 否則 quick＋routes：只掃抽樣，再加上這批「改到的頁」。src/app/(zh)/blog/[slug]/page.tsx → /blog、src/app/en/tools/jpy/** → /en/tools/jpy、
 *   content/blog/foo.mdx → /blog/foo＋/en/blog/foo、首頁區塊（src/features/home/components/**）→ / 跟 /en。/ 跟 /en 只算那一頁本身，不含底下的頁
 * - 改到元件（2026-12-12，e2e-map.json 的 scanImporters，目前 src/features/**）：有給 importers（import-graph.js 的反向 import 圖）就往回找用到它的
 *   page／layout，有給 sitemap 就展開成實際網址（routes 裡寫 `=/ja/tools/tokyo-weather` ＝只有這一頁，pickScanPaths 認得）；沒有 sitemap 就用路由前綴。
 *   受影響的頁（全部元件加起來、不重複）超過 scanAffectedMax（150）→ 總機模式改成 full；工人模式不加這些頁、記在 deferred
 * @param {{ quick?: boolean, importers?: Map<string, Set<string>>, sitemap?: string[] | null }} [opts]
 * @returns {{ full: boolean, routes: string[], why: string, capWhy?: string, deferred?: string,
 *   affected: { file: string, routes: string[], pages: number | null }[], affectedPages: number | null, capped: boolean }}
 */
function scanScope(files, map, opts = {}) {
  const { quick = false, importers, sitemap } = opts;
  const full = compile(map.scanFull ?? []);
  const viaImports = compile(map.scanImporters ?? []);
  const max = map.scanAffectedMax ?? 150;
  const routes = new Set();
  const affected = [];
  let deferred = ""; // quick 模式：碰到本來會升成 full 的檔案，記下第一個、不升級（工人模式用，全掃留給總機）
  for (const raw of files) {
    const file = raw.replaceAll("\\", "/");
    if (hit(full, file)) {
      if (!quick) return { full: true, routes: [], why: file, capWhy: "", affected: [], affectedPages: null, capped: false };
      deferred ||= file;
      continue;
    }
    let m;
    if ((m = /^src\/app\/(?:\(zh\)\/)?(en\/)?(.*)$/.exec(file)) && !file.startsWith("src/app/api/")) {
      const segs = m[2].split("/");
      const dirs = segs.slice(0, -1).filter((x) => !/^\(.*\)$/.test(x));
      const stop = dirs.findIndex((x) => x.startsWith("["));
      const keep = stop < 0 ? dirs : dirs.slice(0, stop);
      // src/app/(zh)/page.tsx → /；src/app/en/page.tsx → /en。en 前綴只在「en/ 底下」才加（zh 路由群組沒有前綴）
      const base = (m[1] ? ["en", ...keep] : keep).join("/");
      if (!file.startsWith("src/app/(zh)/") && !m[1] && keep.length === 0 && segs.length === 1) continue; // src/app/layout.tsx 之類：scanFull 已處理
      routes.add(`/${base}`);
    } else if ((m = /^content\/blog\/(.+?)(?:\.en)?\.mdx$/.exec(file))) {
      routes.add(`/blog/${m[1]}`);
      routes.add(`/en/blog/${m[1]}`);
    } else if (file.startsWith("src/features/home/components/")) {
      routes.add("/");
      routes.add("/en");
    }
    if (importers && hit(viaImports, file)) {
      const rs = routeFilesFor(file, importers).map(routeOf);
      if (rs.length === 0) continue;
      const pages = sitemap ? expandRoutes(rs, sitemap) : null;
      affected.push({ file, routes: rs.map((r) => (r.exact ? r.route : `${r.route}/**`)), pages: pages ? pages.length : null, add: pages ? pages.map((p) => `=${p}`) : rs.map(staticPrefix) });
    }
  }
  // 受影響的頁：全部元件聯集；沒有 sitemap 不知道頁數，改用路由檔數估（動態路由一個大約 10 頁）
  const extra = new Set(affected.flatMap((a) => a.add));
  const affectedPages = sitemap ? extra.size : null;
  const routeCount = new Set(affected.flatMap((a) => a.routes)).size;
  const capped = sitemap ? extra.size > max : routeCount > Math.ceil(max / 10);
  const out = affected.map((a) => ({ file: a.file, routes: a.routes, pages: a.pages }));
  const sort = (xs) => [...xs].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  let capWhy = "";
  if (capped) {
    capWhy = `元件改動影響 ${sitemap ? `${extra.size} 頁` : `${routeCount} 個路由檔（找不到 sitemap，用路由檔數估）`}，超過上限 ${max} 頁（${out.map((a) => a.file).join("、")}）`;
    if (!quick) return { full: true, routes: [], why: capWhy, capWhy, affected: out, affectedPages, capped };
    deferred ||= capWhy;
  } else for (const r of extra) routes.add(r);
  return { full: false, routes: sort(routes), why: "", capWhy, deferred, affected: out, affectedPages, capped };
}

module.exports = { globToRegExp, loadMap, selectSpecs, listSpecs, listTools, conventionSpec, changedFiles, scanScope, MAP_FILE };

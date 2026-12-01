// `node scripts/test-server.js e2e --changed` 的挑選邏輯（2026-12-02）：依改到的檔案，從 scripts/lib/e2e-map.json 挑出要跑的 spec。
// 對照規則全在 JSON（改規則不用動這支）；這裡只有「glob 比對、第一條符合的規則、合併 smoke」。純函式，單元測試 e2e-select.test.ts。
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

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

function loadMap(file = MAP_FILE) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * @param {string[]} files 改到的檔案（相對 repo 根目錄、正斜線）
 * @param {object} map e2e-map.json 的內容
 * @param {string[]} [available] 實際存在的 spec 名稱（不含 .spec.ts）；有給就會濾掉不存在的
 * @returns {{ specs: string[], all: boolean, ignored: string[], reasons: Record<string,string[]>, env: Record<string,string> }}
 *   env：只因為「固定 smoke」才被挑到的 spec，可以用精簡模式跑（map.smokeEnv，例：a11y 只掃兩頁）；被別的規則挑到就照完整跑
 */
function selectSpecs(files, map, available) {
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

  for (const raw of files) {
    const file = raw.replaceAll("\\", "/");
    if (hit(ignore, file)) { ignored.push(file); continue; }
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

  let specs = [...picked].toSorted();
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
  return { specs, all, ignored, reasons, env };
}

function listSpecs(repo) {
  return fs.readdirSync(path.join(repo, "e2e")).filter((f) => f.endsWith(".spec.ts")).map((f) => f.slice(0, -".spec.ts".length)).toSorted();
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
  return [...out].toSorted();
}

module.exports = { globToRegExp, loadMap, selectSpecs, listSpecs, changedFiles, MAP_FILE };

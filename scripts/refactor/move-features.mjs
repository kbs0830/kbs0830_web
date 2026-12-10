// 以功能為單位搬檔（2026-12-09，docs/architecture.md）：讀 features-map.json，git mv、改寫全 repo 的引用、產生各功能的 index.ts。
//
// 跑（在 repo 根目錄）：
//   node scripts/refactor/move-features.mjs            搬檔＋改引用＋改文件裡的路徑＋產生 index.ts
//   node scripts/refactor/move-features.mjs --dry      只印會做什麼，不動檔案
//   node scripts/refactor/move-features.mjs --index    只重新產生 src/features/*/index.ts（照目前的跨功能 import）
//
// 可以重複執行（idempotent）：
//   - 搬檔：舊檔在、新檔不在才 git mv；已經搬過的略過；兩邊都在就停下來（要人看）
//   - 改引用：每個 import 先照「搬家前」的檔案配置解析（importer 用它的舊位置）；解析得到就換成新位置，
//     解析不到但照「現在」的配置解析得到，代表已經改過，不動
//   - 文字裡的路徑：只換「完整的舊路徑」字串，新路徑不會再被比對到
//
// 改哪些地方：
//   - 程式碼（src、e2e、scripts、根目錄設定檔）的 import／export from／import()／vi.mock()／require() 路徑
//   - src 到 scripts/ 的相對路徑（../../../scripts/lib/x.js）改成 @scripts/lib/x.js
//   - src 裡「整行註解」提到的舊路徑
//   - 文件、技能檔、腳本（.md、.ps1、.js、.mjs、.json、.py、.yml）裡的舊路徑字串
//   - 不改：content/blog*（已發布的文章，改了 HTML 會變）、content/drafts、src 裡的字串常數（例：作品頁內文提到的程式路徑，
//     那是頁面上看得到的字，12/22 GSC 觀察期內 HTML 不能變）
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
process.chdir(ROOT);
const DRY = process.argv.includes("--dry");
const ONLY_INDEX = process.argv.includes("--index");
const posix = path.posix;

const MAP = JSON.parse(fs.readFileSync("scripts/refactor/features-map.json", "utf8"));
// 動手前先檢查對照表（Copilot 審查 2026-12-09）：一對一（兩個舊檔不能搬到同一個新路徑）、新舊不互相重疊（A→B、B→C 會連鎖）、
// 舊路徑都在 src/lib 或 src/components、新路徑都在 src/features 或 src/shared（或 src/app/_shell）
(function validateMap() {
  const problems = [];
  const seen = new Map();
  for (const [from, to] of Object.entries(MAP)) {
    if (seen.has(to)) problems.push(`兩個舊檔搬到同一處：${seen.get(to)}、${from} → ${to}`);
    seen.set(to, from);
    if (from === to) problems.push(`沒有搬：${from}`);
    if (Object.hasOwn(MAP, to)) problems.push(`新路徑又是別人的舊路徑（會連鎖）：${from} → ${to}`);
    if (!/^src\/(lib|components)\//.test(from)) problems.push(`舊路徑不在 src/lib、src/components：${from}`);
    if (!/^src\/(features\/[\w-]+|shared|app\/_shell)\//.test(to)) problems.push(`新路徑不在 src/features、src/shared：${to}`);
  }
  if (problems.length) {
    console.error(`features-map.json 有 ${problems.length} 個問題，什麼都沒動：\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
})();
const REV = Object.fromEntries(Object.entries(MAP).map(([a, b]) => [b, a]));
// 被 Node 直接執行的 .ts（scripts/render-diagrams.mjs、build-favicon.mjs）：彼此只能用相對路徑＋.ts，不能用別名
const NODE_RUN = new Set(["src/features/projects/lib/projects.ts", "src/features/projects/lib/mermaid-config.ts", "src/features/projects/lib/diagram-key.ts", "src/shared/site/brand-icon.ts", "src/features/projects/lib/en/projects.ts"]);

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const lsFiles = () => git("ls-files", "-z").split("\0").filter(Boolean).filter((f) => fs.existsSync(f));

// ── 1. 搬檔 ──────────────────────────────────────────────────────────────
function moveFiles() {
  let moved = 0, skipped = 0;
  for (const [from, to] of Object.entries(MAP)) {
    const a = fs.existsSync(from), b = fs.existsSync(to);
    if (a && b) throw new Error(`新舊都在，不知道要用哪個：${from} → ${to}`);
    if (!a && b) { skipped++; continue; }
    if (!a && !b) throw new Error(`新舊都不在：${from}`);
    if (DRY) { console.log(`mv ${from} → ${to}`); moved++; continue; }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    git("mv", from, to);
    moved++;
  }
  // 搬空的舊資料夾刪掉（git mv 不會刪空資料夾）
  if (!DRY) for (const d of ["src/lib", "src/components"]) removeEmptyDirs(d);
  console.log(`搬檔：${moved} 個，已經搬過 ${skipped} 個`);
}
function removeEmptyDirs(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) removeEmptyDirs(posix.join(d, e.name));
  if (fs.readdirSync(d).length === 0) fs.rmdirSync(d);
}

// ── 2. 改引用 ────────────────────────────────────────────────────────────
const EXTS = ["", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".mts", "/index.ts", "/index.tsx", "/index.js"];
function resolveIn(set, importer, spec) {
  let base;
  if (spec.startsWith("@/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith("@scripts/")) base = "scripts/" + spec.slice("@scripts/".length);
  else if (spec.startsWith("./") || spec.startsWith("../")) base = posix.normalize(posix.join(posix.dirname(importer), spec));
  else return null;
  for (const e of EXTS) if (set.has(base + e)) return base + e;
  return undefined;
}
function makeSpec(orig, importerNew, targetNew) {
  const keepExt = /\.(ts|tsx|js|mjs|cjs|json|css|mts)$/.test(orig) && !orig.endsWith("/index.ts");
  const strip = (p) => (keepExt ? p : p.replace(/\/index\.(tsx?|js)$/, "").replace(/\.(tsx?|js|mjs|mts)$/, ""));
  // src → scripts/ 一律走 @scripts 別名（取代 ../../../scripts/lib/x.js）
  if (importerNew.startsWith("src/") && targetNew.startsWith("scripts/") && !NODE_RUN.has(importerNew)) return "@scripts/" + targetNew.slice("scripts/".length);
  if (orig.startsWith("@/") && targetNew.startsWith("src/")) return "@/" + strip(targetNew.slice(4));
  if (orig.startsWith("@scripts/")) return "@scripts/" + targetNew.slice("scripts/".length);
  let rel = posix.relative(posix.dirname(importerNew), strip(targetNew));
  if (!rel.startsWith(".")) rel = "./" + rel;
  return rel;
}
// import／export from／import()／vi.mock()／require()／vi.importActual() 的路徑
const SPEC_RE = /((?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.(?:mock|doMock|importActual|unmock)\(\s*|\brequire\(\s*|\brequire\.resolve\(\s*)["'])([^"'\n]+)(["'])/g;
const CODE_RE = /\.(ts|tsx|mts|mjs|js|cjs)$/;

function rewriteImports(files) {
  const nowSet = new Set(files);
  const oldSet = new Set(files.map((f) => REV[f] ?? f));
  let changedFiles = 0, changedSpecs = 0;
  const unresolved = [];
  for (const f of files) {
    if (!CODE_RE.test(f)) continue;
    if (!/^(src|e2e|scripts)\//.test(f) && !/^[^/]+\.(ts|mts|mjs|js)$/.test(f)) continue;
    if (f.startsWith("scripts/refactor/")) continue;
    // 還沒搬（--dry）：f 是舊路徑；搬過了：f 是新路徑
    const oldImporter = MAP[f] ? f : (REV[f] ?? f);
    const newImporter = MAP[f] ?? f;
    const src = fs.readFileSync(f, "utf8");
    let n = 0;
    const out = src.replace(SPEC_RE, (all, pre, spec, q) => {
      const oldTarget = resolveIn(oldSet, oldImporter, spec);
      if (oldTarget === null) return all;
      const nowTarget = resolveIn(nowSet, MAP[f] ? oldImporter : f, spec);
      // 照舊配置解析不到：已經改過（照新配置解析得到）或本來就壞的
      if (oldTarget === undefined) {
        if (nowTarget === undefined) unresolved.push(`${f}: ${spec}`);
        // src → scripts 還是相對路徑的，改走別名
        if (nowTarget && f.startsWith("src/") && nowTarget.startsWith("scripts/") && !spec.startsWith("@scripts/") && !NODE_RUN.has(f)) {
          n++;
          return pre + makeSpec(spec, f, nowTarget) + q;
        }
        return all;
      }
      const newTarget = MAP[oldTarget] ?? oldTarget;
      const next = makeSpec(spec, newImporter, newTarget);
      if (next === spec) return all;
      n++;
      return pre + next + q;
    });
    if (n) {
      changedFiles++;
      changedSpecs += n;
      if (!DRY) fs.writeFileSync(f, out);
    }
  }
  console.log(`改引用：${changedFiles} 個檔、${changedSpecs} 處`);
  if (unresolved.length) console.log(`解析不到（沒動）：\n  ${unresolved.join("\n  ")}`);
}

// ── 3. 文字裡的路徑（文件、腳本、src 的註解）───────────────────────────────
// 舊路徑 → 新路徑；同時處理「沒有副檔名」與「整個資料夾」（資料夾裡的檔全部搬到同一個新資料夾才換）
function buildTextPairs() {
  const pairs = [];
  for (const [from, to] of Object.entries(MAP)) {
    pairs.push([from, to]);
    const noExt = from.replace(/\.(tsx?|mts)$/, "");
    if (noExt !== from) pairs.push([noExt, to.replace(/\.(tsx?|mts)$/, "")]);
  }
  // 資料夾
  const dirs = {};
  for (const [from, to] of Object.entries(MAP)) {
    const parts = from.split("/");
    for (let i = 2; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/") + "/";
      const rest = from.slice(d.length);
      const toDir = to.endsWith(rest) ? to.slice(0, to.length - rest.length) : null;
      (dirs[d] ??= new Set()).add(toDir ?? "×");
    }
  }
  for (const [d, set] of Object.entries(dirs)) {
    if (set.size === 1 && !set.has("×")) pairs.push([d, [...set][0]]);
  }
  // 長的先換（避免 lib/tra/ 先吃掉 lib/tra/faq.ts 的情況被打亂）
  pairs.sort((a, b) => b[0].length - a[0].length);
  return pairs;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function makeReplacer(pairs, { bare }) {
  // 一次比對全部：src/<舊>、@/<舊（去掉 src/）>、（文件裡）<舊（去掉 src/）>
  const table = new Map();
  for (const [from, to] of pairs) {
    table.set(from, to);
    table.set("@/" + from.slice(4), "@/" + to.slice(4));
    if (bare) table.set(from.slice(4), to.slice(4));
  }
  const keys = [...table.keys()].sort((a, b) => b.length - a.length);
  const re = new RegExp(`(?<![\\w./@-])(${keys.map(esc).join("|")})(?![\\w-])`, "g");
  const reBack = new RegExp(`(?<![\\w.\\\\-])(${pairs.map(([f]) => esc(f.replaceAll("/", "\\"))).join("|")})(?![\\w-])`, "g");
  const back = new Map(pairs.map(([f, t]) => [f.replaceAll("/", "\\"), t.replaceAll("/", "\\")]));
  return (text, backslash) => {
    let n = 0;
    let out = text.replace(re, (m) => (n++, table.get(m)));
    if (backslash) out = out.replace(reBack, (m) => (n++, back.get(m)));
    return [out, n];
  };
}
function rewriteText(files) {
  const pairs = buildTextPairs();
  const docReplace = makeReplacer(pairs, { bare: true });
  const codeReplace = makeReplacer(pairs, { bare: true });
  let changed = 0;
  const touched = [];
  for (const f of files) {
    if (f.startsWith("content/") || f.startsWith("scripts/refactor/") || f.startsWith("public/")) continue;
    if (f === "pnpm-lock.yaml") continue;
    const isDoc = /\.(md|mdx|ps1|psm1|json|py|yml|yaml|txt|bat)$/.test(f) || (/\.(js|mjs|cjs)$/.test(f) && f.startsWith("scripts/"));
    const isSrcCode = /^(src|e2e)\//.test(f) && CODE_RE.test(f) || /^[^/]+\.(ts|mts|mjs)$/.test(f) || (f.startsWith("scripts/") && /\.(ts|mts)$/.test(f));
    if (!isDoc && !isSrcCode) continue;
    if (f.startsWith("src/") && !CODE_RE.test(f)) continue;
    const text = fs.readFileSync(f, "utf8");
    let out, n = 0;
    if (isDoc) {
      [out, n] = docReplace(text, /\.(ps1|psm1|bat)$/.test(f));
    } else {
      // src、e2e、設定檔：只改「整行註解」
      out = text.split("\n").map((line) => {
        const t = line.trimStart();
        if (!(t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("{/*"))) return line;
        const [l, k] = codeReplace(line, false);
        n += k;
        return l;
      }).join("\n");
    }
    if (n && out !== text) {
      changed++;
      touched.push(`${f}（${n}）`);
      if (!DRY) fs.writeFileSync(f, out);
    }
  }
  console.log(`文字路徑：${changed} 個檔`);
  if (DRY) console.log("  " + touched.join("\n  "));
}

// ── 4. 各功能的 index.ts（公開 API 清單）───────────────────────────────────
// 別的功能「實際用到」本功能的哪些東西，就列哪些。index.ts 本身不給人 import（lint 擋）：
// 用的人直接 import 這裡列出的檔案路徑，避免 barrel 把用不到的 client 元件拖進別的頁面（Next 文件 local-development.md「Barrel files」）。
const IMPORT_RE = /^\s*(?:import|export)\s+(type\s+)?([^;"']*?)\s+from\s+["'](@\/features\/([^/"']+)\/[^"']+)["']/gm;
const SIDE_RE = /^\s*import\s+["'](@\/features\/([^/"']+)\/[^"']+)["']/gm;
function generateIndexes(files) {
  const feats = fs.readdirSync("src/features").filter((d) => fs.statSync(posix.join("src/features", d)).isDirectory());
  const api = Object.fromEntries(feats.map((f) => [f, new Map()])); // spec → {names:Set, types:Set, ns:bool, def:bool}
  for (const f of files) {
    if (!/^src\/features\/[^/]+\//.test(f) || !CODE_RE.test(f) || /\.test\.tsx?$/.test(f) || f.endsWith("/index.ts")) continue;
    const self = f.split("/")[2];
    const text = fs.readFileSync(f, "utf8");
    for (const m of text.matchAll(IMPORT_RE)) {
      const [, typeAll, clause, spec, owner] = m;
      if (owner === self || !api[owner]) continue;
      const e = api[owner].get(spec) ?? { names: new Set(), types: new Set(), ns: false, def: null, users: new Set() };
      e.users.add(self);
      const c = clause.trim();
      const star = c.match(/\*\s+as\s+(\w+)/);
      if (star) e.ns = true;
      const braces = c.match(/\{([\s\S]*)\}/);
      const defMatch = c.match(/^(\w+)\s*(,|$)/);
      if (defMatch && defMatch[1] !== "type") e.def = defMatch[1];
      if (braces) {
        for (let part of braces[1].split(",")) {
          part = part.trim();
          if (!part) continue;
          const isType = !!typeAll || part.startsWith("type ");
          const name = part.replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
          if (name === "default") { e.def ??= "default"; continue; }
          (isType ? e.types : e.names).add(name);
        }
      }
      api[owner].set(spec, e);
    }
    // 只有副作用的 import（CSS）
    for (const m of text.matchAll(SIDE_RE)) {
      const [, spec, owner] = m;
      if (owner === self || !api[owner]) continue;
      const e = api[owner].get(spec) ?? { names: new Set(), types: new Set(), ns: false, def: null, users: new Set(), side: true };
      e.users.add(self);
      api[owner].set(spec, e);
    }
  }
  let written = 0;
  for (const feat of feats) {
    const entries = [...api[feat].entries()].toSorted(([a], [b]) => a.localeCompare(b));
    const lines = [
      `// ${feat} 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。`,
      `// 用的時候直接 import 檔案路徑（例：\`@/features/${feat}/lib/x\`），**不要 import 這支 index.ts**——`,
      `// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。`,
      `// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。`,
    ];
    if (entries.length === 0) lines.push("", "export {};");
    else lines.push("");
    const seen = new Set();
    // 不同檔有同名的 export：index.ts 裡同一個名字只能出現一次，後面的加上檔名前綴
    const uniq = (name, rel) => {
      if (!seen.has(name)) { seen.add(name); return name; }
      const alias = `${posix.basename(rel).replace(/\W/g, "_")}_${name}`;
      seen.add(alias);
      return `${name} as ${alias}`;
    };
    for (const [spec, e] of entries) {
      const rel = "./" + spec.slice(`@/features/${feat}/`.length);
      const users = `// ← ${[...e.users].toSorted((a, b) => a.localeCompare(b)).join("、")}`;
      if (e.side) { lines.push(`import "${rel}"; ${users}`); continue; }
      if (e.ns) { lines.push(`export * from "${rel}"; ${users}`); continue; }
      const parts = [];
      if (e.def) parts.push(`default as ${uniq(e.def === "default" ? posix.basename(rel).replace(/\W/g, "_") : e.def, rel).split(" as ").pop()}`);
      for (const n of [...e.names].toSorted((a, b) => a.localeCompare(b))) parts.push(uniq(n, rel));
      for (const t of [...e.types].toSorted((a, b) => a.localeCompare(b))) if (!e.names.has(t)) parts.push(`type ${uniq(t, rel)}`);
      if (parts.length === 0) lines.push(`export {} from "${rel}"; ${users}`);
      else lines.push(`export { ${parts.join(", ")} } from "${rel}"; ${users}`);
    }
    const file = posix.join("src/features", feat, "index.ts");
    const content = lines.join("\n") + "\n";
    if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) continue;
    written++;
    if (!DRY) fs.writeFileSync(file, content);
  }
  console.log(`index.ts：${feats.length} 個功能，更新 ${written} 個`);
}

if (ONLY_INDEX) {
  generateIndexes(lsFiles().concat(untracked()));
} else {
  // 改引用要用「搬之前」的檔案清單算舊位置，所以先搬再用現在的清單（REV 會換回舊路徑）
  moveFiles();
  const files = DRY ? lsFiles() : lsFiles().concat(untracked());
  rewriteImports(files);
  rewriteText(files);
  if (!DRY) generateIndexes(lsFiles().concat(untracked()));
}
function untracked() {
  return git("ls-files", "-z", "--others", "--exclude-standard").split("\0").filter(Boolean);
}

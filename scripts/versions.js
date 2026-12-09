// 一支指令印出「目前程式的版本」全表（2026-12-09）。CommonJS。
// 以前使用者問「更新呢？目前程式的版本」，總機要手動查十幾次（winget、npm、Renovate PR、Dependabot），現在跑這支就好。
//
//   node scripts/versions.js            全部（約 10～20 秒，winget 最慢）
//   node scripts/versions.js --no-winget
//   node scripts/versions.js --json
//
// 內容：
//   1. 執行環境：Node（同大版本最新、最新 LTS）、pnpm——跟桌機實際裝的比
//   2. package.json 每個直接相依：裝的版本（正式站 node_modules）vs npm 最新版，差幾級（major／minor／patch）
//      別名（typescript＝TS 6 別名、@typescript/native＝TS 7）照真正的套件名查；Renovate 有鎖版本的（typescript <7、@types/node <27）會註明
//   3. winget 看得到的升級（正式站相關的標 ★：Node、cloudflared、Ollama、Git、gh）
//   4. 開著的 Renovate PR 跟 CI 狀態、Dependabot 安全警示
// 不顯示發布日期：npm 的完整 metadata 很大（next 幾十 MB）。要升之前自己看 pnpm 的 24 小時保護期、Renovate 的 3 天。
// 只讀，不裝任何東西（桌機不能手動 pnpm install，見 CLAUDE.md）。

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { diffLevel, realName, parseWinget } = require("./lib/versions.js");

const has = (f) => process.argv.includes(`--${f}`);
const run = (cmd, a, opts = {}) => {
  try {
    // 不開 shell：gh 的參數有 &，經過 cmd 會被切斷（12/09 Dependabot 警示讀不到就是這個）。pnpm 在 Windows 是 .cmd，另外用 cmd /c 叫
    return execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024, ...opts }).trim();
  } catch {
    return "";
  }
};

// worktree 沒有 node_modules：用正式站那份（git common dir 的上一層）
const repo = path.dirname(path.resolve(run("git", ["rev-parse", "--git-common-dir"]) || ".git"));
const here = path.resolve(".");
const pkg = JSON.parse(fs.readFileSync(path.join(here, "package.json"), "utf8"));

const LOCKED = { typescript: "Renovate 鎖 <7（TS 6 別名，給 typescript-eslint／next build）", "@types/node": "Renovate 鎖 <27（跟桌機 Node 大版本）" };
const PROD_WINGET = new Set(["OpenJS.NodeJS.LTS", "Cloudflare.cloudflared", "Ollama.Ollama", "Git.Git", "GitHub.cli"]);

/** @param {string} url */
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "kbs0830-versions" } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
const latestOf = (name) => getJson(`https://registry.npmjs.org/${name.replace("/", "%2f")}/latest`).then((j) => j.version);

function installed(name) {
  for (const root of [here, repo]) {
    const f = path.join(root, "node_modules", name, "package.json");
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")).version;
  }
  return "";
}

/** 同時最多 n 個 @template T @param {(() => Promise<T>)[]} jobs @param {number} n */
async function pool(jobs, n) {
  const out = new Array(jobs.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < jobs.length) {
        const k = i++;
        out[k] = await jobs[k]().catch((e) => `ERR ${e.message}`);
      }
    }),
  );
  return out;
}

const MARK = { same: "　", patch: "p", minor: "m", major: "M", ahead: "↑", "?": "?" };

(async () => {
  const result = {};

  // 1. 執行環境
  const nodeCur = process.version.slice(1);
  const pnpmCur = process.platform === "win32" ? run("cmd", ["/d", "/c", "pnpm", "-v"]) : run("pnpm", ["-v"]);
  const [nodeIndex, pnpmLatest] = await Promise.all([getJson("https://nodejs.org/dist/index.json").catch(() => []), latestOf("pnpm").catch(() => "?")]);
  const major = nodeCur.split(".")[0];
  const sameMajorRow = nodeIndex.find((r) => r.version.startsWith(`v${major}.`));
  const sameMajor = sameMajorRow?.version.slice(1) ?? "?";
  const lts = nodeIndex.find((r) => r.lts)?.version.slice(1) ?? "?";
  // 目前版本之後有沒有安全性更新（nodejs.org 的 security 欄位）——winget 常常晚幾天才上架（12/09：26.15.0 安全更新 12/07 發布，winget 只到 26.14.0）
  const securityAfter = nodeIndex.filter((r) => r.version.startsWith(`v${major}.`) && r.security && diffLevel(nodeCur, r.version) !== "same" && diffLevel(nodeCur, r.version) !== "ahead").map((r) => `${r.version.slice(1)}（${r.date}）`);
  result.runtime = [
    { name: "Node", current: nodeCur, latest: sameMajor, note: `最新 LTS ${lts}${securityAfter.length ? `；⚠️ 之後有安全性更新：${securityAfter.join("、")}` : ""}` },
    { name: "pnpm", current: pnpmCur, latest: pnpmLatest, note: "" },
  ];

  // 2. 直接相依
  const deps = [
    ...Object.entries(pkg.dependencies ?? {}).map(([n, s]) => ({ n, s, dev: false })),
    ...Object.entries(pkg.devDependencies ?? {}).map(([n, s]) => ({ n, s, dev: true })),
  ];
  const latest = await pool(deps.map((d) => () => latestOf(realName(d.n, d.s))), 12);
  result.packages = deps.map((d, k) => {
    const cur = installed(d.n);
    const real = realName(d.n, d.s);
    return { name: d.n, real: real !== d.n ? real : undefined, dev: d.dev, spec: d.s, current: cur, latest: latest[k], level: diffLevel(cur, latest[k]), note: LOCKED[d.n] ?? "" };
  });

  // 3. winget
  if (!has("no-winget") && process.platform === "win32") {
    result.winget = parseWinget(run("winget", ["upgrade", "--include-unknown", "--accept-source-agreements"], { timeout: 120_000 })).map((w) => ({ ...w, prod: PROD_WINGET.has(w.id) }));
  }

  // 4. Renovate PR、Dependabot
  const prs = run("gh", ["pr", "list", "--state", "open", "--json", "number,title,author,statusCheckRollup,mergeable"]);
  result.prs = prs
    ? JSON.parse(prs).map((p) => {
        const checks = p.statusCheckRollup ?? [];
        const bad = checks.filter((c) => ["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED"].includes(c.conclusion ?? c.state));
        const pending = checks.filter((c) => (c.status && c.status !== "COMPLETED") || c.state === "PENDING");
        return { number: p.number, title: p.title, ci: bad.length ? `失敗 ${bad.map((c) => c.name ?? c.context).join("、")}` : pending.length ? "跑中" : checks.length ? "全過" : "沒有檢查" };
      })
    : null;
  const alerts = run("gh", ["api", "repos/{owner}/{repo}/dependabot/alerts?state=open&per_page=100"]);
  result.alerts = alerts
    ? JSON.parse(alerts).map((a) => ({ pkg: a.dependency?.package?.name, severity: a.security_advisory?.severity, fixed: a.security_vulnerability?.first_patched_version?.identifier ?? "", summary: a.security_advisory?.summary }))
    : null;

  if (has("json")) return console.log(JSON.stringify(result, null, 2));

  const pad = (s, n) => String(s ?? "").padEnd(n);
  console.log("== 執行環境");
  for (const r of result.runtime) console.log(`  ${pad(r.name, 6)} ${pad(r.current, 10)} → ${pad(r.latest, 10)} ${diffLevel(r.current, r.latest) === "same" ? "最新" : "有新版"}  ${r.note}`);

  console.log("\n== 套件（M＝大版本、m＝小版本、p＝修補；空白＝最新）");
  const outdated = result.packages.filter((p) => p.level !== "same");
  for (const p of result.packages) {
    const alias = p.real ? `（${p.real}）` : "";
    console.log(`  ${MARK[p.level] ?? "?"} ${pad(p.name + alias, 44)} ${pad(p.current || "沒裝", 12)} → ${pad(p.latest, 12)} ${p.note}`);
  }
  const by = (l) => outdated.filter((p) => p.level === l).length;
  console.log(`  共 ${result.packages.length} 個，大版本 ${by("major")}、小版本 ${by("minor")}、修補 ${by("patch")} 個可升`);

  if (result.winget) {
    console.log("\n== winget 可升級（★＝正式站相關）");
    for (const w of result.winget) console.log(`  ${w.prod ? "★" : "　"} ${pad(w.id, 32)} ${pad(w.version, 20)} → ${w.available}`);
    if (!result.winget.length) console.log("  （沒有）");
  }

  console.log("\n== 開著的 PR");
  if (!result.prs) console.log("  （gh 讀不到）");
  else if (!result.prs.length) console.log("  （沒有）");
  else for (const p of result.prs) console.log(`  #${p.number} ${p.title}｜CI：${p.ci}`);

  console.log("\n== Dependabot 安全警示");
  if (!result.alerts) console.log("  （gh 讀不到：權限或網路）");
  else if (!result.alerts.length) console.log("  （沒有）");
  else for (const a of result.alerts) console.log(`  ${pad(a.severity, 9)} ${pad(a.pkg, 16)} 修正版 ${pad(a.fixed, 10)} ${a.summary ?? ""}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

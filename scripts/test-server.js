// 手動驗證用的測試 server（port 3200～3299）：build、起站、跑 E2E、關站一個指令搞定，好幾個 Claude session 同時測也不會打架（2026-11-29）。
//
//   node scripts/test-server.js start [--port 3207] [--no-build] [--real-data] [--radar] [--ttl 120]
//   node scripts/test-server.js e2e [--port 3207] [e2e/xxx.spec.ts …]   對自己開的 server 跑 Playwright（暫時的 config，跑完刪）
//   node scripts/test-server.js stop [--port 3207] [--keep-build]       沒給 port＝停掉「這個資料夾」開的全部
//   node scripts/test-server.js list                                    列出所有 session 開著的測試 server
//
// 為什麼要這支（2026-11-29 實際發生的事）：
// - 大家都手動 `next build`＋`node scripts/server.js &`：port 跟 build 資料夾（.next-test、.next-test3）撞在一起，
//   一個 3201 被丟到背景後沒人關，開了一個多小時
// - 測試 server 寫正式站的 data/、logs/：E2E 的請求記進正式的 server.log（25 分鐘 6563 筆），還一起輪詢樹莓派、搶同一個暫存檔
// - 18:15 部署時同時有兩個測試 build、dev server、E2E 在跑，部署的 build 光讀 next.config.ts 就花了 24.6 秒，
//   postcss 子程序逾時、把那一槽的快取弄壞，之後連續 9 次部署失敗
// 所以這支：
// - 自動找空的 port（不碰 3000 正式站、3100 CI），build 到自己的 .next-test-<port>
// - data／logs 用暫存資料夾（os.tmpdir()/kbs0830-test/<port>），不讀雷達、不記機場看板、不預熱 AI
// - 自己跟底下的 build／server／Playwright 都用「低於正常」的 CPU 優先順序（Windows 的子程序會繼承），部署的 build 優先
// - 正在部署（data/deploying.lock）就先等部署做完再 build
// - server 預設 120 分鐘後自己關（scripts/server.js 的 SERVER_TTL_MIN）
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");

const repo = path.join(__dirname, "..");
// 在 .claude/worktrees/<名字> 裡跑時，正式站資料夾在上三層（部署鎖在那邊的 data/）
const main = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(repo) ? path.resolve(repo, "../../..") : repo;
const registry = path.join(os.tmpdir(), "kbs0830-test");
const PORT_MIN = 3200;
const PORT_MAX = 3299;
const { setTimeout: sleep } = require("node:timers/promises");

function parseArgs(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const next = args[i + 1];
    if (next === undefined || next.startsWith("--")) out[a.slice(2)] = true;
    else { out[a.slice(2)] = next; i++; }
  }
  return out;
}

function lowerPriority() {
  try {
    os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
  } catch {
    // 改不了也照跑
  }
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, "::"); // dual-stack：IPv4、IPv6 有人佔都算佔用
  });
}

/** 佔住 port（2026-11-30）：build 要一分多鐘，以前是 build 前檢查「空的」、build 完才真的開 server——
 *  中間別的 session 也挑到同一個 port 先開了，這邊的 server 起不來（EADDRINUSE），檢查卻打到對方的 server 回 200，以為成功。
 *  現在挑到就先用一個空的 listener 佔著，build 完、開 server 前一刻才放掉 */
function reserve(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(null));
    s.once("listening", () => resolve(s));
    s.listen(port, "::"); // dual-stack：IPv4、IPv6 有人佔都算佔用
  });
}

async function pickPort(wanted) {
  if (wanted) {
    const p = Number(wanted);
    if (!(p >= PORT_MIN && p <= PORT_MAX)) throw new Error(`--port 只能 ${PORT_MIN}～${PORT_MAX}（3000 是正式站、3100 是 CI）`);
    const holder = await reserve(p);
    if (!holder) throw new Error(`port ${p} 已經有人在用：node scripts/test-server.js list`);
    return { port: p, holder };
  }
  for (let p = PORT_MIN; p <= PORT_MAX; p++) {
    const holder = await reserve(p);
    if (holder) return { port: p, holder };
  }
  throw new Error(`${PORT_MIN}～${PORT_MAX} 全滿：node scripts/test-server.js list 看看誰沒關`);
}

/** 正在聽這個 port 的 PID（Windows 的 netstat；別的系統回 null，就不比對） */
function pidOnPort(port) {
  if (process.platform !== "win32") return null;
  try {
    const out = require("node:child_process").execFileSync("netstat", ["-ano", "-p", "TCP"], { encoding: "utf8", windowsHide: true });
    for (const line of out.split(/\r?\n/)) {
      const f = line.trim().split(/\s+/); // Proto  Local  Foreign  State  PID
      if (f.length >= 5 && f[3] === "LISTENING" && f[1].endsWith(`:${port}`)) return Number(f[4]);
    }
  } catch {
    // 查不到就不比對
  }
  return null;
}

const stateFile = (port) => path.join(registry, String(port), "state.json");
function readStates() {
  if (!fs.existsSync(registry)) return [];
  return fs
    .readdirSync(registry)
    .filter((d) => /^\d+$/.test(d))
    .flatMap((d) => {
      try {
        return [JSON.parse(fs.readFileSync(stateFile(d), "utf8"))];
      } catch {
        return [];
      }
    });
}

/** 正在部署就等（deploy.ps1 開始時寫 data/deploying.lock、結束刪掉）。超過 30 分鐘的鎖當成上次部署當掉留下的 */
async function waitForDeploy() {
  const lock = path.join(main, "data", "deploying.lock");
  let told = false;
  for (let i = 0; i < 180; i++) {
    if (!fs.existsSync(lock)) return;
    if (Date.now() - fs.statSync(lock).mtimeMs > 30 * 60_000) return;
    if (!told) { console.log("正式站正在部署，等部署做完再 build（最多 15 分鐘）…"); told = true; }
    await sleep(5000);
  }
}

const resolveFrom = (pkg) => path.dirname(require.resolve(`${pkg}/package.json`, { paths: [repo] }));

function get(port, p = "/") {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: p, timeout: 5000 }, (res) => {
      res.resume();
      resolve(res.statusCode || 0);
    });
    req.on("error", () => resolve(0));
    req.on("timeout", () => { req.destroy(); resolve(0); });
  });
}

function tail(file, n = 30) {
  try {
    return fs.readFileSync(file, "utf8").split(/\r?\n/).slice(-n).join("\n");
  } catch {
    return "";
  }
}

async function start(a) {
  lowerPriority();
  const { port, holder } = await pickPort(a.port);
  const base = path.join(registry, String(port));
  const dataDir = path.join(base, "data");
  const logsDir = path.join(base, "logs");
  fs.rmSync(base, { recursive: true, force: true });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });
  if (a["real-data"]) {
    // 正式資料的 JSON 複製一份來測（admin.db 是 WAL 模式不能直接複製，要的話用 node scripts/admin-db.js backup <檔>）
    for (const f of fs.readdirSync(path.join(main, "data"))) {
      if (f.endsWith(".json")) fs.copyFileSync(path.join(main, "data", f), path.join(dataDir, f));
    }
  }
  const distDir = `.next-test-${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    NEXT_DIST_DIR: distDir,
    DATA_DIR: dataDir,
    LOGS_DIR: logsDir,
    AIRPORT_DELAY_RECORDER: "0",
    OLLAMA_PREWARM: "0",
    SERVER_TTL_MIN: String(a.ttl ?? 120),
  };
  if (!a.radar) env.RADAR_HOST = ""; // 空字串＝不讀真的雷達（server.js 不會再從 .env.local 補回來）
  const nextBin = path.join(resolveFrom("next"), "dist", "bin", "next");

  if (!a["no-build"]) {
    await waitForDeploy();
    // tsconfig.deploy.json 每次重抄一份乾淨的（跟 deploy.ps1 一樣）：Next 每次 build 都把 <distDir>/types 加進它的 include、
    // 不會拿掉，留著的話之前哪一輪沒刪乾淨的 .next-test-<port> 會被一起型別檢查——2026-11-30 上游刪了 3 個頁面之後，
    // 舊資料夾的 types 還指著那 3 頁，build 直接 TS2307 失敗（跟要測的改動無關）
    fs.copyFileSync(path.join(repo, "tsconfig.json"), path.join(repo, "tsconfig.deploy.json"));
    const buildLog = path.join(base, "build.log");
    console.log(`build → ${distDir}（低優先順序，log：${buildLog}）…`);
    const t = Date.now();
    const out = fs.openSync(buildLog, "w");
    const r = spawnSync(process.execPath, [nextBin, "build"], { cwd: repo, env, stdio: ["ignore", out, out], windowsHide: true });
    fs.closeSync(out);
    if (r.status !== 0) {
      console.error(`build 失敗（exit ${r.status}）：\n${tail(buildLog)}`);
      process.exit(1);
    }
    console.log(`build 完成（${Math.round((Date.now() - t) / 1000)} 秒）`);
  } else if (!fs.existsSync(path.join(repo, distDir))) {
    throw new Error(`--no-build 但 ${distDir} 不存在，先不加 --no-build 跑一次`);
  }

  // build 完才放掉佔位的 listener，馬上開 server（中間只差幾毫秒，別的 session 搶不到）
  await new Promise((r) => holder.close(r));
  const outFile = path.join(base, "server.out");
  const out = fs.openSync(outFile, "w");
  const child = spawn(process.execPath, [path.join(repo, "scripts", "server.js")], {
    cwd: repo,
    env,
    detached: true,
    stdio: ["ignore", out, out],
    windowsHide: true,
  });
  child.unref();
  fs.closeSync(out);
  const state = { port, pid: child.pid, root: repo, distDir, base, startedAt: Date.now(), ttlMin: Number(env.SERVER_TTL_MIN) };
  fs.writeFileSync(stateFile(port), JSON.stringify(state, null, 2));
  for (let i = 0; i < 60; i++) {
    if (!alive(child.pid)) break; // 自己的 server 已經結束（例如 EADDRINUSE）：不要被別人的 server 回 200 騙過
    const code = await get(port);
    if (code >= 200 && code < 400) {
      const owner = pidOnPort(port);
      if (owner && owner !== child.pid) {
        console.error(`port ${port} 回應的是別的程式（pid ${owner}），不是剛開的 server（pid ${child.pid}）：\n${tail(outFile)}`);
        await stopOne(state, { "keep-build": true });
        process.exit(1);
      }
      console.log(`✓ http://localhost:${port}  pid ${child.pid}，${state.ttlMin} 分鐘後自己關`);
      console.log(`  E2E：node scripts/test-server.js e2e --port ${port} [spec…]　關：node scripts/test-server.js stop --port ${port}`);
      return;
    }
    if (!alive(child.pid)) break;
    await sleep(2000);
  }
  console.error(`server 沒起來：\n${tail(outFile)}`);
  await stopOne(state, { "keep-build": true });
  process.exit(1);
}

function mine(a) {
  const states = readStates();
  if (a.port) return states.filter((s) => s.port === Number(a.port));
  return states.filter((s) => path.resolve(s.root) === path.resolve(repo));
}

function e2e(a) {
  lowerPriority();
  const [s] = mine(a);
  if (!s || !alive(s.pid)) throw new Error("找不到自己開著的測試 server：先 node scripts/test-server.js start");
  const cfg = path.join(repo, `playwright.local-${s.port}.config.ts`);
  fs.writeFileSync(
    cfg,
    `import base from "./playwright.config";\nexport default { ...base, use: { ...base.use, baseURL: "http://localhost:${s.port}" }, webServer: undefined };\n`,
  );
  try {
    const cli = path.join(resolveFrom("@playwright/test"), "cli.js");
    const r = spawnSync(process.execPath, [cli, "test", "-c", cfg, "--reporter=line", ...a._], { cwd: repo, stdio: "inherit" });
    process.exitCode = r.status ?? 1;
  } finally {
    fs.rmSync(cfg, { force: true });
  }
}

async function stopOne(s, a) {
  if (alive(s.pid)) {
    try {
      process.kill(s.pid);
    } catch {
      // 已經結束
    }
  }
  for (let i = 0; i < 20 && !(await portFree(s.port)); i++) await sleep(500);
  const free = await portFree(s.port);
  // build 資料夾一個 300～800MB：預設一起刪（--keep-build 留著，下次可以 --no-build）
  for (const dir of [a["keep-build"] ? null : path.join(s.root, s.distDir), s.base]) {
    if (!dir) continue;
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    } catch (e) {
      console.warn(`刪不掉 ${dir}：${e.message}`);
    }
  }
  console.log(`${free ? "✓ 已關" : "⚠ 還沒關掉"} :${s.port}（pid ${s.pid}）`);
}

async function stop(a) {
  const list = mine(a);
  if (list.length === 0) {
    console.log(a.port ? `${a.port} 不是用這支開的（或已經關了）` : "這個資料夾沒有開著的測試 server");
    return;
  }
  for (const s of list) await stopOne(s, a);
}

function list() {
  const states = readStates();
  if (states.length === 0) return console.log("沒有測試 server");
  for (const s of states.toSorted((x, y) => x.port - y.port)) {
    const min = Math.round((Date.now() - s.startedAt) / 60_000);
    console.log(`:${s.port}  ${alive(s.pid) ? "執行中" : "已結束"}  pid ${s.pid}  開了 ${min} 分鐘（${s.ttlMin} 分鐘自動關）  ${s.root}`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
const a = parseArgs(rest);
fs.mkdirSync(registry, { recursive: true });
const run = { start: () => start(a), e2e: () => e2e(a), stop: () => stop(a), list: () => list() }[cmd];
if (!run) {
  console.log("用法：node scripts/test-server.js start|e2e|stop|list（見檔案開頭）");
  process.exitCode = 1;
} else {
  Promise.resolve()
    .then(run)
    .catch((e) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    });
}

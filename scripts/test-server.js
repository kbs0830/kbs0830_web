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
// - build 跟 E2E 要排隊（2026-12-02，scripts/lib/build-queue.js）：同時最多 TEST_BUILD_SLOTS（預設 1，2026-12-02 從 2 收緊）台 build、TEST_E2E_SLOTS（預設 1）台 E2E，
//   其他照先來後到等，每 30 秒印「前面還有 N 個，大約等 M 分鐘」，等超過 TEST_QUEUE_TIMEOUT_MIN（預設 30）分鐘放棄。
//   開著讓人看的 server 不佔名額；部署優先（有部署在跑就不開始新的）。12/02 凌晨 7 台一起 build＋E2E，正式站部署的「產生靜態頁」從 7.6 秒變 111 秒
//   只想測排隊本身：TEST_SERVER_FAKE_BUILD=<秒> 把 build 換成等幾秒、不開 server（TEST_SERVER_FAKE_E2E=<秒> 同理，子行程會真的被壓成低優先順序）；TEST_QUEUE_DIR=<暫存資料夾> 跟真的隊伍分開
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createQueue } = require("./lib/build-queue.js");
const { sampleCpuPct, pickWorkers } = require("./lib/cpu-load.js");

const repo = path.join(__dirname, "..");
// 在 .claude/worktrees/<名字> 裡跑時，正式站資料夾在上三層（部署鎖在那邊的 data/）
const main = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(repo) ? path.resolve(repo, "../../..") : repo;
const registry = path.join(os.tmpdir(), "kbs0830-test");
const PORT_MIN = 3200;
const PORT_MAX = 3299;
const { setTimeout: sleep } = require("node:timers/promises");
const envNum = (name, def) => (Number(process.env[name]) > 0 ? Number(process.env[name]) : def);
const queue = createQueue({
  dir: process.env.TEST_QUEUE_DIR || path.join(registry, "queue"),
  slots: { build: envNum("TEST_BUILD_SLOTS", 1), e2e: envNum("TEST_E2E_SLOTS", 1) },
  deploying,
});
const queueTimeoutMs = envNum("TEST_QUEUE_TIMEOUT_MIN", 30) * 60_000;

/** 排隊拿名額 → 做 → 記下花多久（下次估等待時間用）→ 放掉名額 */
async function heavy(kind, info, work, { recordHistory = true } = {}) {
  const slot = await queue.acquire(kind, info, { timeoutMs: queueTimeoutMs });
  if (slot.waitedMs >= 5000) console.log(`輪到了（排了 ${Math.round(slot.waitedMs / 1000)} 秒）`);
  try {
    const r = await work();
    if (recordHistory) queue.record(kind, Date.now() - slot.startedAt);
    return r;
  } finally {
    slot.release();
  }
}

/** 非同步跑子程序（不用 spawnSync：排隊的心跳要靠事件迴圈，build 兩分鐘卡住的話別人會以為這張牌子死了） */
function runChild(args, opts) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, args, { windowsHide: true, ...opts });
    // 明確把子行程壓成 BelowNormal（Windows 本來會繼承，這裡不靠繼承：Playwright 開的 Chrome 也是它的子行程）
    try {
      if (c.pid) os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // 改不了也照跑
    }
    c.on("error", () => resolve(1));
    c.on("exit", (code) => resolve(code ?? 1));
  });
}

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

/** 正在部署嗎（deploy.ps1 開始時寫 data/deploying.lock、結束刪掉）。超過 30 分鐘的鎖當成上次部署當掉留下的。排隊時用：部署中不開始新的 build／E2E */
function deploying() {
  const lock = path.join(main, "data", "deploying.lock");
  try {
    return Date.now() - fs.statSync(lock).mtimeMs < 30 * 60_000;
  } catch {
    return false;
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

  const fake = Number(process.env.TEST_SERVER_FAKE_BUILD) > 0 ? Number(process.env.TEST_SERVER_FAKE_BUILD) : 0;
  if (fake) {
    // 只測排隊：build 換成等幾秒，不開 server。用預設隊伍時不記歷史（不要把真 build 的估計時間拉短）
    await heavy("build", { port, root: repo }, async () => {
      console.log(`[假 build] 開始 :${port}（${fake} 秒）`);
      await sleep(fake * 1000);
      console.log(`[假 build] 完成 :${port}`);
    }, { recordHistory: !!process.env.TEST_QUEUE_DIR });
    await new Promise((r) => holder.close(r));
    fs.rmSync(base, { recursive: true, force: true });
    return;
  }

  if (!a["no-build"]) {
    // tsconfig.deploy.json 每次重抄一份乾淨的（跟 deploy.ps1 一樣）：Next 每次 build 都把 <distDir>/types 加進它的 include、
    // 不會拿掉，留著的話之前哪一輪沒刪乾淨的 .next-test-<port> 會被一起型別檢查——2026-11-30 上游刪了 3 個頁面之後，
    // 舊資料夾的 types 還指著那 3 頁，build 直接 TS2307 失敗（跟要測的改動無關）
    fs.copyFileSync(path.join(repo, "tsconfig.json"), path.join(repo, "tsconfig.deploy.json"));
    const buildLog = path.join(base, "build.log");
    const ok = await heavy("build", { port, root: repo }, async () => {
      console.log(`build → ${distDir}（低優先順序，log：${buildLog}）…`);
      const t = Date.now();
      const out = fs.openSync(buildLog, "w");
      const status = await runChild([nextBin, "build"], { cwd: repo, env, stdio: ["ignore", out, out] });
      fs.closeSync(out);
      if (status !== 0) {
        console.error(`build 失敗（exit ${status}）：\n${tail(buildLog)}`);
        return false;
      }
      console.log(`build 完成（${Math.round((Date.now() - t) / 1000)} 秒）`);
      return true;
    });
    if (!ok) process.exit(1);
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

async function e2e(a) {
  lowerPriority();
  const fakeE2e = Number(process.env.TEST_SERVER_FAKE_E2E) > 0 ? Number(process.env.TEST_SERVER_FAKE_E2E) : 0;
  if (fakeE2e) {
    // 只測排隊與優先順序：E2E 換成一個睡幾秒的子行程（跟真的一樣走 runChild），不需要開著的 server
    await heavy("e2e", { root: repo }, async () => {
      const pct = await sampleCpuPct(300);
      console.log(`[假 e2e] 開始（${fakeE2e} 秒）CPU ${pct}% → worker ${pickWorkers(pct, 3)}`);
      return runChild(["-e", `setTimeout(()=>{},${fakeE2e * 1000})`], { cwd: repo, stdio: "inherit" });
    }, { recordHistory: !!process.env.TEST_QUEUE_DIR });
    return;
  }
  const [s] = mine(a);
  if (!s || !alive(s.pid)) throw new Error("找不到自己開著的測試 server：先 node scripts/test-server.js start");
  const cfg = path.join(repo, `playwright.local-${s.port}.config.ts`);
  try {
    const cli = path.join(resolveFrom("@playwright/test"), "cli.js");
    // 失敗的 E2E 也記進歷史：花的時間一樣是別人要等的時間
    process.exitCode = await heavy("e2e", { port: s.port, root: repo }, async () => {
      // 拿到名額後才量 CPU（排隊等了多久都不影響）：忙的時候 Playwright worker 降成 1～2；TEST_E2E_WORKERS 可強制指定
      let workersOverride = "";
      const forced = Number(process.env.TEST_E2E_WORKERS);
      if (forced > 0) workersOverride = `workers: ${forced}, `;
      else {
        const base = 3; // playwright.config.ts 的 workers
        const pct = await sampleCpuPct(Number(process.env.TEST_CPU_SAMPLE_MS) || 3000);
        const w = pickWorkers(pct, base);
        if (w < base) {
          console.log(`CPU ${pct}% 偏忙，E2E 的 Playwright worker 從 ${base} 降成 ${w}`);
          workersOverride = `workers: ${w}, `;
        }
      }
      fs.writeFileSync(
        cfg,
        `import base from "./playwright.config";
export default { ...base, ${workersOverride}use: { ...base.use, baseURL: "http://localhost:${s.port}" }, webServer: undefined };
`,
      );
      return runChild([cli, "test", "-c", cfg, "--reporter=line", ...a._], { cwd: repo, stdio: "inherit" });
    });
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
  if (states.length === 0) console.log("沒有測試 server");
  for (const s of states.toSorted((x, y) => x.port - y.port)) {
    const min = Math.round((Date.now() - s.startedAt) / 60_000);
    console.log(`:${s.port}  ${alive(s.pid) ? "執行中" : "已結束"}  pid ${s.pid}  開了 ${min} 分鐘（${s.ttlMin} 分鐘自動關）  ${s.root}`);
  }
  // 排隊中的 build／E2E（開著的 server 不佔名額，不在這裡）
  const dur = (ms) => (ms < 120_000 ? `${Math.round(ms / 1000)} 秒` : `${Math.round(ms / 60_000)} 分鐘`);
  const ago = (t) => dur(Date.now() - t);
  for (const kind of ["build", "e2e"]) {
    const q = queue.status(kind);
    if (q.running.length === 0 && q.waiting.length === 0) continue;
    console.log(`\n${kind}（同時 ${q.slots} 台，平常一次約 ${dur(q.typicalMs)}）${deploying() ? "　⚠ 正式站正在部署，新的先等" : ""}`);
    for (const t of q.running) console.log(`  跑   :${t.port ?? "?"}  pid ${t.pid}  已跑 ${ago(t.startedAt)}  ${t.root ?? ""}`);
    q.waiting.forEach((t, i) => console.log(`  排 ${i + 1} :${t.port ?? "?"}  pid ${t.pid}  已等 ${ago(t.enqueuedAt)}  ${t.root ?? ""}`));
  }
}

const [cmd, ...rest] = process.argv.slice(2);
const a = parseArgs(rest);
fs.mkdirSync(registry, { recursive: true });
// Ctrl+C 也走正常結束，排隊的號碼牌才會被刪掉（行程被硬砍的話，別人看到 pid 不在也會清掉）
process.on("SIGINT", () => process.exit(130));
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

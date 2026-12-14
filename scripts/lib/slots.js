// 前門底下的「槽」管理（TODO U1，2026-12-01）：每個槽是一個 scripts/next-worker.js 子行程（Next server，只聽 127.0.0.1 的隨機 port）。
//
// 部署的零停機切換（deploy.ps1 → scripts/frontdoor-ctl.js → 這裡的控制 API）：
//   activate <槽>：新版在旁邊開起來 → 健檢（首頁 200＋首頁引用的第一個 JS chunk 200）→ 預熱（最多 60 秒）→ 新請求改送新版。
//                  舊版留著當備援（standby），手上的請求照樣做完。健檢沒過就關掉新版、線上完全沒動
//   commit：部署健檢過了，舊版等手上的請求跑完（最多 60 秒）再關
//   rollback：切回還開著的舊版（瞬間），新版關掉
//   部署腳本中途當掉沒有 commit／rollback 的話，15 分鐘後自動 commit（不要兩版一直同時開著吃記憶體）
// 上線中的 worker 自己掛掉：備援還在就切過去，不然原地重開（1、2、4…最多 30 秒退避），這段期間前門回 503＋Retry-After
"use strict";

const crypto = require("node:crypto");
const { PEER_HEADER } = require("./peer-header.js");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { fork } = require("node:child_process");
const { setTimeout: sleep } = require("node:timers/promises");
const { workerReportArgs, describeExit, pruneReports } = require("./node-reports.js");

const WORKER_SCRIPT = path.join(__dirname, "..", "next-worker.js");
const READY_TIMEOUT_MS = 120_000; // prepare() 平常 1～3 秒；機器很忙時（好幾個 session 在 build）給寬一點
const HEALTH_TIMEOUT_MS = 90_000;
const WARM_BEFORE_SWITCH_MS = 60_000;
const DRAIN_MAX_MS = 60_000;
const AUTO_COMMIT_MS = 15 * 60_000;

/** 槽的寫法：".live/.next-a"（程式在 .live、build 在 .live/.next-a）或 ".next-a"（正式站資料夾本身）——跟 data/next-dist-dir.txt 同一套 */
function resolveSlot(projectDir, spec) {
  const s = String(spec || ".next").trim();
  const m = s.match(/^(.+)[\\/]([^\\/]+)$/);
  const appDir = m ? path.join(projectDir, m[1]) : projectDir;
  const distDir = m ? m[2] : s;
  return { spec: s, appDir, distDir, distAbs: path.join(appDir, distDir) };
}

// ── 小工具：對某個 port 打 GET
function get(port, p, { timeoutMs = 20_000, maxBody = 0, ua = "kbs0830-warmup" } = {}) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: p, headers: { "user-agent": ua, ...(p.startsWith("/admin") ? { [PEER_HEADER]: "127.0.0.1" } : {}) }, timeout: timeoutMs }, (res) => {
      const chunks = [];
      let size = 0;
      res.on("data", (c) => {
        if (size < maxBody) {
          chunks.push(c);
          size += c.length;
        }
      });
      res.on("end", () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", () => resolve({ status: 0, body: "" }));
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolve({ status: 0, body: "", error: e.message }));
  });
}

// ── 預熱（2026-11-26，原本在 server.js）：重啟／部署後第一個請求要載入該頁的程式碼，實測首頁 5 秒、後台 /admin/mail 7 秒，暖機後 40～120ms。
// UA 用 kbs0830- 開頭、直接打 worker（不經過前門）：不算進未過濾流量、不寫 server.log；後台登入紀錄也認這個 UA 略過（features/admin/lib/login-log.ts）
const WARM_PATHS = [
  "/", "/blog", "/radar", "/status", "/stats", "/resume",
  "/admin", "/admin/ops", "/admin/traffic", "/admin/todo", "/admin/reports", "/admin/done", // /admin/mail 12/14 併進報表（轉址）
];

async function mapPool(items, limit, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

/** 2026-11-27（TODO U2）：Cache Components 的 "use cache" 快取在記憶體、每次重開就清空，所以上面幾頁打完再照 sitemap 把其餘公開頁面打一輪（同時 4 個） */
async function warmUp(port) {
  const t0 = Date.now();
  for (const p of WARM_PATHS) await get(port, p);
  const sitemap = (await get(port, "/sitemap.xml", { maxBody: 1 << 20 })).body;
  const rest = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]).filter((p) => !WARM_PATHS.includes(p));
  await mapPool(rest, 4, (p) => get(port, p));
  return { paths: WARM_PATHS.length + rest.length, ms: Date.now() - t0 };
}

/** 新版能不能上線：首頁 200，而且首頁引用的第一個 JS chunk 也 200（verify-deploy.ps1 同一套判斷，這裡在切過去「之前」先做一次） */
async function checkHealth(port, timeoutMs = HEALTH_TIMEOUT_MS) {
  const home = await get(port, "/", { timeoutMs, maxBody: 2 << 20, ua: "kbs0830-healthcheck" });
  if (home.status !== 200) return { ok: false, reason: `首頁 HTTP ${home.status}${home.error ? `（${home.error}）` : ""}` };
  const chunk = home.body.match(/\/_next\/static\/[^"'\s)]+?\.js/);
  if (!chunk) return { ok: false, reason: "首頁 HTML 裡找不到 /_next/static 的 JS" };
  const js = await get(port, chunk[0], { timeoutMs: 20_000, ua: "kbs0830-healthcheck" });
  if (js.status !== 200) return { ok: false, reason: `${chunk[0]} HTTP ${js.status}` };
  return { ok: true, reason: `首頁 200、${chunk[0]} 200` };
}

class Worker {
  constructor(slot) {
    this.slot = slot;
    this.child = null;
    this.port = 0;
    this.inflight = 0;
    this.agent = new http.Agent({ keepAlive: true, maxSockets: Infinity, maxFreeSockets: 64 });
    this.startedAt = Date.now();
    this.retiring = false;
    this.exited = false;
  }
  info() {
    return { slot: this.slot.spec, pid: this.child && this.child.pid, port: this.port, inflight: this.inflight, startedAt: new Date(this.startedAt).toISOString() };
  }
}

/**
 * @param {object} o
 * @param {string} o.projectDir
 * @param {string} o.stateFile  控制 API 的位址、token、目前哪一槽（frontdoor-ctl.js 讀）
 * @param {number} o.publicPort
 * @param {(line: string) => void} o.log
 * @param {Record<string,string>} [o.workerEnv]  額外給 worker 的環境變數
 * @param {boolean} [o.warm]  切換前要不要預熱（KBS_NO_WARMUP 時 false）
 * @param {string | null} [o.reportDir]  Node 診斷報告的資料夾（lib/node-reports.js）；有給才帶 --report-* 選項
 * @param {string} [o.healthDir]  worker 沒留報告時，server.log 那一行指去看的 logs/health/
 */
// onEvent（2026-12-13）：worker 開好／結束時通知前門，寫進 logs/health/（worker 被 kill 時自己寫不了 exit，只能由前門記）
function createSlotManager({ projectDir, stateFile, publicPort, log, workerEnv = {}, warm = true, onEvent = null, reportDir = null, healthDir }) {
  const emit = (ev, fields) => {
    try {
      if (onEvent) onEvent(ev, fields);
    } catch {}
  };
  let active = null;
  let previous = null; // 切換後留著的舊版（rollback 用）
  let lastDistAbs = null; // 上一版的 build 資料夾（舊版 chunk 從這裡補）
  let busy = null;
  let autoCommitTimer = null;
  let control = null;
  const token = crypto.randomBytes(16).toString("hex");
  const retiring = new Set();

  function writeState() {
    const state = {
      pid: process.pid,
      port: publicPort,
      control: control ? control.address().port : 0,
      token,
      active: active && active.info(),
      previous: previous && previous.info(),
      retiring: [...retiring].map((w) => w.info()),
      updatedAt: new Date().toISOString(),
    };
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
    } catch (e) {
      log(`[WARN] frontdoor 狀態檔寫不進去：${e.message}`);
    }
  }

  function spawnWorker(spec) {
    const slot = resolveSlot(projectDir, spec);
    const w = new Worker(slot);
    return new Promise((resolve, reject) => {
      if (!fs.existsSync(slot.distAbs)) return reject(new Error(`槽 ${slot.spec} 不存在（${slot.distAbs}）`));
      // 資料夾不在的話 Node 寫不了報告（實測：Failed to open Node.js report file … errno 2），不會自己建
      if (reportDir) {
        try {
          fs.mkdirSync(reportDir, { recursive: true });
        } catch {}
      }
      const child = fork(WORKER_SCRIPT, [], {
        cwd: slot.appDir,
        env: { ...process.env, ...workerEnv, NEXT_DIST_DIR: slot.distDir, KBS_WORKER_SLOT: slot.spec },
        // Node 診斷報告（2026-12-13，lib/node-reports.js）：OOM／內部 fatal error 時寫 logs/node-reports/。存取違規（0xC0000005）抓不到，見那支檔案開頭
        execArgv: [...process.execArgv, ...(reportDir ? workerReportArgs(reportDir) : [])],
        stdio: ["ignore", "inherit", "inherit", "ipc"],
        windowsHide: true,
      });
      w.child = child;
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`槽 ${slot.spec} ${READY_TIMEOUT_MS / 1000} 秒內沒開好`));
      }, READY_TIMEOUT_MS);
      child.on("message", (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "log") log(msg.line);
        else if (msg.type === "ready") {
          clearTimeout(timer);
          w.port = msg.port;
          log(`[front-door] 槽 ${slot.spec} 開好了：pid ${child.pid} → 127.0.0.1:${w.port}（${Date.now() - w.startedAt}ms）`);
          emit("worker-ready", { slot: slot.spec, wpid: child.pid, ms: Date.now() - w.startedAt });
          resolve(w);
        }
      });
      child.on("exit", (code, signal) => {
        clearTimeout(timer);
        w.exited = true;
        w.agent.destroy();
        emit("worker-exit", {
          slot: slot.spec,
          wpid: child.pid,
          code: code ?? signal,
          as: w.discarded ? "discarded" : w.retiring ? "retired" : !w.port ? "failed-to-start" : w === active ? "active" : w === previous ? "standby" : "other",
          up: Math.round((Date.now() - w.startedAt) / 1000),
        });
        // 非 0 結束（自己死掉，不是被我們 kill：那是 code null＋signal）：server.log 記一行診斷報告在哪，再輪替報告
        if (reportDir && typeof code === "number" && code !== 0) {
          try {
            log(describeExit({ dir: reportDir, pid: child.pid ?? 0, code, slot: slot.spec, healthDir }));
            pruneReports(reportDir);
          } catch {}
        }
        reject(new Error(`槽 ${slot.spec} 開到一半就結束了（exit ${code ?? signal}）`));
        onWorkerExit(w, code ?? signal);
      });
    });
  }

  function onWorkerExit(w, code) {
    retiring.delete(w);
    if (w.discarded) return; // activate 失敗、自己關掉的新版
    if (w.retiring) {
      log(`[front-door] 舊版 ${w.slot.spec}（pid ${w.child.pid}）已關`);
      writeState();
      return;
    }
    if (!w.port) return; // 還沒開好就掛：spawnWorker 的 reject 會處理
    if (w === previous) {
      log(`[WARN] [front-door] 備援的舊版 ${w.slot.spec} 自己結束了（exit ${code}）`);
      previous = null;
      writeState();
      return;
    }
    if (w !== active) return;
    log(`[ERROR] [front-door] 上線中的 ${w.slot.spec}（pid ${w.child.pid}）自己結束了（exit ${code}）`);
    if (previous && !previous.exited) {
      active = previous;
      previous = null;
      log(`[front-door] 改由還開著的 ${active.slot.spec} 服務`);
      writeState();
      return;
    }
    active = null;
    writeState();
    void respawn(w.slot.spec);
  }

  async function respawn(spec) {
    for (let attempt = 0; !active; attempt++) {
      await sleep(Math.min(30_000, 1000 * 2 ** attempt));
      if (active) return;
      try {
        const w = await spawnWorker(spec);
        if (active) {
          w.discarded = true;
          w.child.kill();
          return;
        }
        active = w;
        log(`[front-door] 重開 ${spec} 成功（第 ${attempt + 1} 次）`);
        writeState();
        if (warm) warmUp(w.port).then((r) => log(`warmup done ${r.paths} paths ${r.ms}ms`)).catch(() => {});
      } catch (e) {
        log(`[ERROR] [front-door] 重開 ${spec} 失敗：${e.message}`);
      }
    }
  }

  function retire(w, why) {
    if (!w || w.retiring) return;
    w.retiring = true;
    retiring.add(w);
    writeState();
    void (async () => {
      const t0 = Date.now();
      while (w.inflight > 0 && Date.now() - t0 < DRAIN_MAX_MS && !w.exited) await sleep(200);
      const left = w.inflight;
      log(`[front-door] 關掉 ${w.slot.spec}（pid ${w.child.pid}，${why}；等手上的請求 ${Date.now() - t0}ms${left ? `，逾時還剩 ${left} 個` : ""}）`);
      if (w.exited) return;
      try {
        w.child.send({ type: "shutdown" });
      } catch {}
      await sleep(15_000);
      if (!w.exited) w.child.kill();
      w.agent.destroy();
    })();
  }

  /** 開機：開指標檔指的那一槽（開好就算，預熱在背景） */
  async function start(spec) {
    active = await spawnWorker(spec);
    writeState();
    return active;
  }

  async function activate(spec, signal) {
    if (busy) throw Object.assign(new Error(`正在 ${busy}，等它做完`), { status: 409 });
    busy = `activate ${spec}`;
    const t0 = Date.now();
    let w = null;
    try {
      // 還有上一次沒 commit 的舊版：先當作 commit（同時最多兩版）
      if (previous) commit("新的 activate 進來");
      w = await spawnWorker(spec);
      const health = await checkHealth(w.port);
      if (!health.ok) throw new Error(`新版健檢沒過：${health.reason}`);
      let warmed = "略過";
      if (warm) {
        const job = warmUp(w.port);
        const r = await Promise.race([job, sleep(WARM_BEFORE_SWITCH_MS).then(() => null)]);
        warmed = r ? `${r.paths} 頁 ${r.ms}ms` : `${WARM_BEFORE_SWITCH_MS / 1000} 秒還沒打完，其餘切過去之後繼續`;
        if (!r) job.then((x) => log(`warmup done ${x.paths} paths ${x.ms}ms`)).catch(() => {});
      }
      if (signal && signal.aborted) throw new Error("控制端已經斷線，取消切換");
      if (w.exited) throw new Error("新版在切換前結束了");
      // 切換：之後的新請求都進新版；舊版手上的請求照樣做完
      const old = active;
      previous = old;
      active = w;
      if (old) lastDistAbs = old.slot.distAbs;
      clearTimeout(autoCommitTimer);
      autoCommitTimer = setTimeout(() => commit(`activate 之後 ${AUTO_COMMIT_MS / 60_000} 分鐘沒有 commit／rollback`), AUTO_COMMIT_MS);
      autoCommitTimer.unref();
      writeState();
      const ms = Date.now() - t0;
      log(`[front-door] 已切到 ${spec}（${health.reason}；預熱 ${warmed}；共 ${ms}ms）。舊版 ${old ? old.slot.spec : "（無）"} 留著等 commit／rollback`);
      return { ok: true, slot: spec, previous: old && old.slot.spec, health: health.reason, warmed, ms };
    } catch (e) {
      if (w && !w.exited) {
        w.discarded = true;
        w.child.kill();
      }
      log(`[front-door] activate ${spec} 失敗，線上沒動：${e.message}`);
      throw e;
    } finally {
      busy = null;
    }
  }

  function commit(why = "部署健檢通過") {
    clearTimeout(autoCommitTimer);
    const old = previous;
    previous = null;
    if (old) retire(old, why);
    writeState();
    return { ok: true, retired: old && old.slot.spec };
  }

  function rollback() {
    if (!previous || previous.exited) throw Object.assign(new Error("沒有還開著的舊版可以切回去"), { status: 409 });
    clearTimeout(autoCommitTimer);
    const bad = active;
    active = previous;
    previous = null;
    if (bad) lastDistAbs = bad.slot.distAbs;
    if (bad) retire(bad, "rollback");
    writeState();
    log(`[front-door] [ROLLBACK] 切回 ${active.slot.spec}`);
    return { ok: true, slot: active.slot.spec, retired: bad && bad.slot.spec };
  }

  function staticFallbackDirs() {
    const dirs = [];
    if (previous) dirs.push(previous.slot.distAbs);
    if (lastDistAbs && (!active || lastDistAbs !== active.slot.distAbs) && !dirs.includes(lastDistAbs)) dirs.push(lastDistAbs);
    return dirs;
  }

  // ── 控制 API：只聽 127.0.0.1 的隨機 port（Cloudflare Tunnel 只接 3000，外面連不到），還要帶狀態檔裡的 token
  function listenControl() {
    return new Promise((resolve) => {
      control = http.createServer((req, res) => {
        const reply = (status, body) => {
          res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify(body));
        };
        if (req.headers["x-frontdoor-token"] !== token) return reply(403, { ok: false, error: "token 不對" });
        const chunks = [];
        req.on("data", (c) => chunks.length < 16 && chunks.push(c));
        req.on("end", () => {
          let body = {};
          try {
            body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
          } catch {
            return reply(400, { ok: false, error: "body 不是 JSON" });
          }
          const ac = new AbortController();
          res.on("close", () => {
            if (!res.writableFinished) ac.abort();
          });
          const url = (req.url || "").split("?")[0];
          const run = {
            "GET /status": () => ({ ok: true, ...status() }),
            "POST /activate": () => activate(String(body.slot || ""), ac.signal),
            "POST /commit": () => commit(),
            "POST /rollback": () => rollback(),
          }[`${req.method} ${url}`];
          if (!run) return reply(404, { ok: false, error: "沒有這個指令" });
          Promise.resolve()
            .then(run)
            .then((r) => reply(200, r))
            .catch((e) => reply(e.status || 500, { ok: false, error: e.message }));
        });
      });
      control.listen(0, "127.0.0.1", () => {
        writeState();
        resolve(control.address().port);
      });
    });
  }

  function status() {
    return {
      pid: process.pid,
      port: publicPort,
      active: active && active.info(),
      previous: previous && previous.info(),
      retiring: [...retiring].map((w) => w.info()),
      busy,
    };
  }

  return {
    start,
    activate,
    commit,
    rollback,
    status,
    listenControl,
    staticFallbackDirs,
    target: () => active,
    warmActive: () => (active && warm ? warmUp(active.port) : Promise.resolve(null)),
    removeState: () => {
      try {
        const cur = JSON.parse(fs.readFileSync(stateFile, "utf8"));
        if (cur.pid === process.pid) fs.rmSync(stateFile, { force: true });
      } catch {}
    },
  };
}

module.exports = { createSlotManager, resolveSlot, checkHealth, warmUp, WARM_PATHS };

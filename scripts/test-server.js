// 手動驗證用的測試 server（port 3200～3299）：build、起站、跑 E2E、關站一個指令搞定，好幾個 Claude session 同時測也不會打架（2026-11-29）。
//
//   node scripts/test-server.js start [--if-needed] [--port 3207] [--no-build] [--no-cache] [--real-data] [--radar] [--ttl 120]
//   node scripts/test-server.js e2e [--port 3207] [e2e/xxx.spec.ts …]   對自己開的 server 跑 Playwright（暫時的 config，跑完刪）
//   工人模式 vs 總機模式（2026-12-07）：沒帶 --merge ＝工人模式；帶 --merge、或 repo 資料夾名叫 dispatch-merge ＝總機模式。
//     工人模式：e2e --changed 永遠不跑整套（改到 e2e/helpers.ts、playwright 設定也只跑對照表挑得到的 spec＋smoke，印「整套留給總機」）；
//       全站掃描固定 quick（抽樣＋改到的頁），改到全域樣式／layout／共用元件也不升成 full（印「全站掃描留給總機」）；--full 照舊可手動強制
//     總機模式（--merge）：整套、共用元件自動全掃，維持原本行為。start --if-needed 也用同一套規則
//   E2E 卡住自動放行：拿到名額後每 30 秒檢查（TEST_E2E_CHECK_SEC），(a) Playwright 子行程不在了但還沒結束 (b) 自己的測試 server 連兩次沒回應
//     (c) 連續 TEST_E2E_STALL_MIN（預設 16）分鐘 line reporter 沒有新輸出（要大於最長單一測試的 timeout：a11y-sitemap 15 分鐘） → 只砍自己 spawn 的那棵行程樹、放掉名額、exit 非 0 並印原因
//   node scripts/test-server.js e2e [--full] …   掃整份 sitemap 的三支（csp、a11y-sitemap、overflow-320）預設只掃抽樣＋這批改到的頁（改到全域樣式／layout／共用元件就自動全掃；
//     改到 src/features/** 的元件會沿 import 找到用到它的頁加掃，超過 150 頁改全掃，見 scripts/lib/import-graph.js）；--full 強制每頁都掃（每晚的全站掃描見 scripts/nightly-scan.ps1）
//   node scripts/test-server.js e2e --changed [--base origin/main] [--list]   只跑改到的檔案相關的 spec＋smoke（對照表 scripts/lib/e2e-map.json）；--list 只印清單不跑
//   node scripts/test-server.js e2e --last-failed                        只重跑上一輪失敗的（修完失敗不必整套重跑；流程見 .claude/skills/kbs-merge-batch）
//   node scripts/test-server.js stop [--port 3207] [--keep-build]       沒給 port＝停掉「這個資料夾」開的全部
//   node scripts/test-server.js list                                    列出所有 session 開著的測試 server（＋在聽 3200～3299 但沒登記的孤兒，只列不砍）
//   stop／start 搶同一個 port（2026-12-07）：stop 先放 stopping.json 再殺 server、start 跳過正在停的 port；start 一建資料夾就寫 reserve.json，
//     stop 刪資料夾前確認 pid 還是要停的那一台才刪（scripts/lib/test-registry.js）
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
// - build 跟 E2E 要排隊（2026-12-02，scripts/lib/build-queue.js）：同時最多 TEST_BUILD_SLOTS（預設 2、下限 2：2026-12-02 從 2 收到 1，12/08 使用者要下限兩台改回 2，第二台看可用記憶體）台 build，
//   其他照先來後到等，每 30 秒印「前面還有 N 個，大約等 M 分鐘」，等超過 TEST_QUEUE_TIMEOUT_MIN（預設 30）分鐘放棄。
//   開著讓人看的 server 不佔名額；部署優先（有部署在跑就不開始新的）。12/02 凌晨 7 台一起 build＋E2E，正式站部署的「產生靜態頁」從 7.6 秒變 111 秒
// - E2E 名額依 CPU（2026-12-07，使用者：「一次只能跑一台 E2E 改成照 CPU 性能」；scripts/lib/cpu-load.js）：
//   上限 clamp(floor(執行緒/6), 2, 4)（桌機 20 執行緒＝3 台），TEST_E2E_SLOTS 有設就當硬上限。排在名額內、而且已經有別台在跑時，
//   開始前再量一次負載：3 秒 CPU 低於 TEST_E2E_CPU_MAX（預設 70%）、可用記憶體高於 TEST_E2E_MEM_MIN_GB（預設 4）兩個都過才開始，
//   沒過就下一輪再看（原因寫在號碼牌 wait，看板跟 list 都看得到）。**沒有任何 E2E 在跑時一律放行**（不量，不會餓死）。
//   總機模式（--merge／dispatch-merge）的 E2E 優先＋下限兩台（2026-12-08 從獨佔改）：在跑的剩 ≤1 台就開始，它在跑時旁邊最多再開 1 台、它在排時後來的工人等
// build 卡住偵測（2026-12-13，健檢 §2.1：一個 build 平常 109 秒、卡在 postcss 3 小時，佔掉 2 個名額之一、stop 還停不掉）：
//   build 輸出檔與 build 資料夾連續 TEST_BUILD_STALL_MIN（預設 15）分鐘沒有新寫入＝卡住 → 只砍自己 spawn 的那棵行程樹（記下來的 pid，不按名稱砍）、
//   丟掉這個 worktree 的 build 快取（上面那個 postcss 事故的快取會是壞的）、放掉名額、印原因（scripts/lib/build-watch.js）。
//   list 對「跑了超過門檻都沒進度」的牌子標「疑似卡住」；stop --port N 對名額表／佔位登記裡的條目也會清（砍它登記的 pid 那棵樹、刪牌子、刪資料夾與 build 快取），
//   不用再請使用者手動；砍之前會確認那個 pid 的命令列真的是 test-server.js
//   排隊多看 commit 使用率：除了可用 RAM，Windows commit（TotalVirtualMemorySize−FreeVirtualMemory）超過 TEST_COMMIT_MAX_PCT（預設 85）也先等（build、E2E 都看；沒人在跑時照樣放行）
// build 快取（2026-12-02）：Turbopack 的編譯快取放在 <distDir>/cache，以前每次 build 都用全新的 .next-test-<port>（stop 還整個刪掉），次次冷 build。
//   現在每個 worktree 在自己的 .next-test-cache/ 留一份：build 前搬進 .next-test-<port>/cache、build 成功後搬回來（同一顆磁碟 rename，不複製），
//   同一個 worktree 第二次以後的 build 就吃得到快取。**不同 worktree 不共用**（程式不同、12/01 發生過快取被污染部署壞掉）；build 失敗就把快取丟掉（跟 deploy.ps1 一樣）；--no-cache 這次不用也不留
//   新 worktree 拿正式站最近一次成功部署的快取（.live/.next-a|b/cache/turbopack）當種子：2026-12-13 實測沒變快、不做——
//   冷 build 136／120／87 秒 vs 種子 129／117 秒（編譯 54／25／19 vs 26／35 秒），差距在負載雜訊內；輸出（路由表、242 個 chunk 檔名、1374 頁 HTML）跟冷 build 完全相同，安全但沒用。
//   原因：worktree 裡 Turbopack root 是正式站資料夾，快取 key 含 .claude/worktrees/<名字>/ 路徑，只有 node_modules 那部分對得上（12/03 複製別的 worktree 也一樣）。
//   熱 build 也只省編譯那段：產生靜態頁（2167 頁）在多個工人同時跑時要 40～77 秒，佔一半以上（細節在 kbs-testing 技能）
//   只想測排隊本身：TEST_SERVER_FAKE_BUILD=<秒> 把 build 換成等幾秒、不開 server（TEST_SERVER_FAKE_E2E=<秒> 同理，子行程會真的被壓成低優先順序）；TEST_QUEUE_DIR=<暫存資料夾> 跟真的隊伍分開
// E2E 進度（2026-12-07，工人看板的進度條）：E2E 跑的時候解析 line reporter 的 [n/N]，數字有變最多每 TEST_E2E_PROGRESS_SEC（預設 5）秒
//   寫進自己的號碼牌（progress: { done, total, at }），跑完把項數記進歷史（history.json 的 runs，看板說明「平常約 N」的樣本、算每項平均）。
//   假 E2E 加 TEST_E2E_FAKE_TOTAL=<項數> 會照 line reporter 的格式印 [n/N]。測試站讀的是 <暫存>/<port>/queue（WORKERS_QUEUE_DIR），不是真的隊伍
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createQueue } = require("./lib/build-queue.js");
const { reservePort, releasePort, markStopping, beingStopped, firstFreePort, removeIfOwned, markReserved, RESERVE, readReservations, parseListeners, findOrphans } = require("./lib/test-registry.js");
const { createProgressTracker } = require("./lib/e2e-progress.js");
const { sampleCpuPct, pickWorkers, settleWorkers, e2eSlotsFor, createCpuMeter, createLoadGate, freeGbNow, commitUsage } = require("./lib/cpu-load.js");
const { killTree, latestMtime, suspectStuck, runStallWatched } = require("./lib/build-watch.js");
const { loadMap, selectSpecs, listSpecs, listTools, changedFiles, scanScope } = require("./lib/e2e-select.js");
const { buildImporters, loadSitemapPaths } = require("./lib/import-graph.js");

const repo = path.join(__dirname, "..");
// 掃整份 sitemap 的三支：全站掃描（scan.full）時一定要跑，不管規則有沒有挑到
const SCAN_SPECS = ["csp", "a11y-sitemap", "overflow-320"];
/** 總機模式：--merge、或資料夾名是 dispatch-merge。其餘（工人）不跑整套、不自動全掃 */
const isMerge = (a) => !!a.merge || path.basename(repo) === "dispatch-merge";
// 在 .claude/worktrees/<名字> 裡跑時，正式站資料夾在上三層（部署鎖在那邊的 data/）
const main = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(repo) ? path.resolve(repo, "../../..") : repo;
const registry = path.join(os.tmpdir(), "kbs0830-test");
// 這個 worktree 自己的 Turbopack 編譯快取（.gitignore 的 /.next-test*/ 已涵蓋）
const cacheHome = path.join(repo, ".next-test-cache");
const PORT_MIN = 3200;
const PORT_MAX = 3299;
const { setTimeout: sleep } = require("node:timers/promises");
const envNum = (name, def) => (Number(process.env[name]) > 0 ? Number(process.env[name]) : def);
// E2E 名額依 CPU（floor(執行緒/6)，1～4；TEST_E2E_SLOTS＝硬上限），輪到時再看一次負載；build 固定 1 台
const e2eCap = e2eSlotsFor(os.availableParallelism(), process.env.TEST_E2E_SLOTS);
const loadGate = createLoadGate();
const buildMemMinGb = envNum("TEST_BUILD_MEM_MIN_GB", 6);
const buildCommitMinGb = envNum("TEST_BUILD_COMMIT_MIN_GB", 10);
const commitMaxPct = envNum("TEST_COMMIT_MAX_PCT", 85);
/** commit 使用率超過門檻先等（讀不到不擋）。build、E2E 共用 */
function commitCheck() {
  const c = commitUsage();
  if (c && c.usedPct >= commitMaxPct)
    return { ok: false, reason: `Windows commit 使用率 ${c.usedPct}%（剩 ${c.freeGb} GB），等降到 ${commitMaxPct}% 以下（關掉閒置的 session 可以騰出來）`, commit: c };
  return { ok: true, commit: c };
}
/** 第二台 build：看可用記憶體＋Windows commit（12/08 RAM 9.7 GB、commit 6.2 GB 時 build 照樣 OOM；12/13 起 commit 也看使用率） */
async function buildGate() {
  const freeGb = freeGbNow();
  if (freeGb < buildMemMinGb) return { ok: false, freeGb, reason: `可用記憶體 ${freeGb} GB，第二台 build 等到 ${buildMemMinGb} GB 以上` };
  const cm = commitCheck();
  if (!cm.ok) return { ok: false, freeGb, reason: cm.reason };
  if (cm.commit && cm.commit.freeGb < buildCommitMinGb)
    return { ok: false, freeGb, reason: `可認可記憶體（commit）只剩 ${cm.commit.freeGb} GB，第二台 build 等到 ${buildCommitMinGb} GB 以上（關掉閒置的 session 可以騰出來）` };
  return { ok: true, freeGb };
}
/** E2E：原本的 CPU／可用記憶體門檻都過了，再看 commit 使用率 */
async function e2eGate() {
  const r = await loadGate.check();
  if (!r.ok) return r;
  const cm = commitCheck();
  return cm.ok ? r : { ...r, ok: false, reason: cm.reason };
}
const cpuMeter = createCpuMeter();
const queue = createQueue({
  dir: process.env.TEST_QUEUE_DIR || path.join(registry, "queue"),
  // build 下限 2（2026-12-08，使用者：「Build跟e2e下限兩台，避免一台卡住整個進度」；12/02 曾從 2 收到 1）：
  // 第二台 build 開始前看可用記憶體（TEST_BUILD_MEM_MIN_GB，預設 6 GB）——12/08 記憶體耗盡害部署的 tsc 掛掉過；CPU 不看（build 本來就吃滿）
  slots: { build: Math.max(2, envNum("TEST_BUILD_SLOTS", 2)), e2e: e2eCap.slots },
  deploying,
  gate: async (kind) => (kind === "e2e" ? e2eGate() : buildGate()),
  basis: { e2e: e2eCap.basis },
  current: () => ({ cpuPct: cpuMeter.pct(), freeGb: freeGbNow() }),
});
const queueTimeoutMs = envNum("TEST_QUEUE_TIMEOUT_MIN", 30) * 60_000;

/**
 * 排隊拿名額 → 做 → 記下花多久（下次估等待時間用）→ 放掉名額。
 * work 會拿到 ctx：ctx.update(patch) 在自己的號碼牌上多寫欄位（E2E 進度）；ctx.items＝這次跑了幾項（記進歷史，看板算每項平均）；
 * ctx.skipHistory＝這次不記（build 失敗：12/13 歷史裡的 2、3 秒就是秒失敗的 build，產生靜態頁就要 20 秒以上，不可能是成功的熱 build，會把「平常約 N 秒」拉低）
 */
async function heavy(kind, info, work, { recordHistory = true } = {}) {
  const slot = await queue.acquire(kind, info, { timeoutMs: queueTimeoutMs });
  if (slot.waitedMs >= 5000) console.log(`輪到了（排了 ${Math.round(slot.waitedMs / 1000)} 秒）`);
  const ctx = { update: slot.update, items: null, skipHistory: false };
  try {
    const r = await work(ctx);
    if (recordHistory && !ctx.skipHistory) queue.record(kind, Date.now() - slot.startedAt, { items: ctx.items });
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

/**
 * E2E 進度寫進自己的號碼牌（2026-12-07，工人看板的進度條）：解析 line reporter 的 [n/N]，數字有變最多每 5 秒寫一次。
 * 寫不進去就算了（只是顯示用），排隊跟卡住偵測不看這個欄位
 */
function progressWriter(ctx) {
  const tracker = createProgressTracker({
    throttleMs: envNum("TEST_E2E_PROGRESS_SEC", 5) * 1000,
    onUpdate: (p) => {
      ctx.items = p.total;
      ctx.update?.({ progress: p });
    },
  });
  return { onOutput: (d) => tracker.feed(d), done: () => tracker.flush() };
}

const stallMin = () => envNum("TEST_E2E_STALL_MIN", 16);
const buildStallMin = () => envNum("TEST_BUILD_STALL_MIN", 15);
const checkSec = () => envNum("TEST_E2E_CHECK_SEC", 30);

/**
 * 跑 E2E 子行程並盯著它（2026-12-07）：有 E2E 卡了 44 分鐘、底下早沒有 Playwright 子行程卻一直佔名額，全隊等。
 * 每 checkMs 檢查：(a) 子行程不在了但還沒結束 (b) 自己的測試 server 連兩次沒回應 (c) stallMs 內輸出都沒有新的一行。
 * 判定卡住就砍整棵子行程樹並回傳 { code: 1, stalled: 原因 }
 */
function runWatched(args, { port, stallMs, checkMs, onSpawn, onOutput, ...opts }) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, args, { windowsHide: true, ...opts, stdio: ["ignore", "pipe", "pipe"] });
    try {
      if (c.pid) os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // 改不了也照跑
    }
    onSpawn?.(c);
    let lastOut = Date.now();
    let portFails = 0;
    let done = false;
    let timer;
    const finish = (r) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      resolve(r);
    };
    // onOutput（進度解析）包 try：不管它出什麼錯，都不能影響卡住偵測跟輸出
    c.stdout.on("data", (d) => {
      lastOut = Date.now();
      process.stdout.write(d);
      try { onOutput?.(d); } catch { /* 進度只是顯示用 */ }
    });
    c.stderr.on("data", (d) => { lastOut = Date.now(); process.stderr.write(d); });
    c.on("error", () => finish({ code: 1 }));
    // TEST_E2E_FAKE_GHOST（測試用）：假裝收不到 exit 事件，模擬「子行程早就不在、卻一直沒結束」
    if (!process.env.TEST_E2E_FAKE_GHOST) c.on("exit", (code) => finish({ code: code ?? 1 }));
    timer = setInterval(() => {
      void (async () => {
        if (done) return;
        let why = "";
        if (!alive(c.pid)) why = `Playwright 子行程（pid ${c.pid}）已經不在了，但 E2E 還沒結束`;
        else if (Date.now() - lastOut >= stallMs) why = `連續 ${Math.round(((Date.now() - lastOut) / 60_000) * 10) / 10} 分鐘沒有新的輸出（測試進度沒前進）`;
        else if (port) {
          portFails = (await get(port)) === 0 ? portFails + 1 : 0;
          if (portFails >= 2) why = `測試 server :${port} 連續沒有回應`;
        }
        if (!why || done) return;
        console.error(`\n⚠ E2E 卡住，自動放行名額：${why}。砍掉子行程樹（pid ${c.pid}）。`);
        killTree(c.pid);
        finish({ code: 1, stalled: why });
      })();
    }, checkMs);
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
  return reservePort(port); // dual-stack；連進來的 socket 馬上關掉（scripts/lib/test-registry.js 說明 2026-12-12 的兩種卡法）
}

async function pickPort(wanted) {
  if (wanted) {
    const p = Number(wanted);
    if (!(p >= PORT_MIN && p <= PORT_MAX)) throw new Error(`--port 只能 ${PORT_MIN}～${PORT_MAX}（3000 是正式站、3100 是 CI）`);
    if (beingStopped(path.join(registry, String(p)))) throw new Error(`port ${p} 正在被關（stop 還在清資料夾），等幾秒再試或換一個 port`);
    const holder = await reserve(p);
    if (!holder) throw new Error(`port ${p} 已經有人在用：node scripts/test-server.js list`);
    return { port: p, holder };
  }
  // 有人正在 stop 的 port 跳過（2026-12-07：A 停 3200、B 同時挑到 3200，A 收尾時把 B 的資料夾刪了）
  const got = await firstFreePort({ min: PORT_MIN, max: PORT_MAX, registry, reserve });
  if (got) {
    if (got.skipped.length) console.log(`跳過正在關的 port：${got.skipped.map((x) => `:${x}`).join("、")}`);
    return { port: got.port, holder: got.holder };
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

/** build 前：把這個 worktree 留著的快取搬進 <distDir>/cache（rename，不複製）。回傳有沒有用到快取 */
function takeCache(distDir) {
  if (!fs.existsSync(cacheHome)) return false;
  try {
    fs.mkdirSync(path.join(repo, distDir), { recursive: true });
    fs.rmSync(path.join(repo, distDir, "cache"), { recursive: true, force: true });
    fs.renameSync(cacheHome, path.join(repo, distDir, "cache"));
    return true;
  } catch (e) {
    console.warn(`快取搬不進來（照冷 build）：${e.message}`);
    return false;
  }
}

/** build 後：成功就把 <distDir>/cache 搬回 .next-test-cache；失敗就丟掉（可能被弄壞，跟 deploy.ps1 一樣）。別的 build 已經先放回去了就丟掉這份 */
function giveBackCache(distDir, keep) {
  const from = path.join(repo, distDir, "cache");
  try {
    if (keep && fs.existsSync(from) && !fs.existsSync(cacheHome)) fs.renameSync(from, cacheHome);
    else fs.rmSync(from, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  } catch (e) {
    console.warn(`快取放不回去（下次冷 build）：${e.message}`);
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
  // --if-needed：只改文件／技能檔／scripts／單元測試時沒有任何 spec 要跑，就不排 build、不開測試站（省掉整段排隊）
  if (a["if-needed"]) {
    const c = changedSpecs(a);
    if (!c.all && c.specs.length === 0) {
      console.log("不用開測試站：這批改動沒有 E2E 要跑（跑 vitest／tsc／lint 就好）。");
      return;
    }
  }
  const { port, holder } = await pickPort(a.port);
  const base = path.join(registry, String(port));
  const dataDir = path.join(base, "data");
  const logsDir = path.join(base, "logs");
  fs.rmSync(base, { recursive: true, force: true });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });
  // 資料夾是我的（server 開好、寫 state.json 後拿掉）：別人的 stop 收尾看到不是它要停的那台，就不會刪（scripts/lib/test-registry.js）
  markReserved(base);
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
    JMA_QUAKE_OFFLINE: "1", // /tools/japan-earthquake 只讀暫存 data/jma-quake.json、不連氣象廳（E2E 自己寫快照；使用者：外部 API 不要太頻繁）
    TYPHOON_OFFLINE: "1", // /tools/typhoon-flights 不連氣象廳、氣象署、機場看板：只讀暫存 data/typhoon-fixture.json（E2E 自己寫）
    OPEN_METEO_OFFLINE: "1", // 天氣、滑雪、空品不連 Open-Meteo：只讀暫存 data/ 的快照（沒有就是「讀不到」）；多台測試站各自空快取打真的 API 會吃光每日額度（2026-12-13）
    TDX_OFFLINE: "1", // TDX 不連線（client 認這個變數，另一個分支加）
    OLLAMA_PREWARM: "0",
    SERVER_TTL_MIN: String(a.ttl ?? 120),
    // 工人看板讀的測試排隊：測試站讀自己的暫存隊伍（E2E 放假號碼牌不會卡到真的隊伍）；
    // 要讓看板看到假的 E2E：TEST_QUEUE_DIR=<這個資料夾> TEST_SERVER_FAKE_E2E=<秒> node scripts/test-server.js e2e
    WORKERS_QUEUE_DIR: path.join(base, "queue"),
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
    await releasePort(holder);
    fs.rmSync(base, { recursive: true, force: true });
    return;
  }

  if (!a["no-build"]) {
    // tsconfig.deploy.json 每次重抄一份乾淨的（跟 deploy.ps1 一樣）：Next 每次 build 都把 <distDir>/types 加進它的 include、
    // 不會拿掉，留著的話之前哪一輪沒刪乾淨的 .next-test-<port> 會被一起型別檢查——2026-11-30 上游刪了 3 個頁面之後，
    // 舊資料夾的 types 還指著那 3 頁，build 直接 TS2307 失敗（跟要測的改動無關）
    fs.copyFileSync(path.join(repo, "tsconfig.json"), path.join(repo, "tsconfig.deploy.json"));
    const buildLog = path.join(base, "build.log");
    const ok = await heavy("build", { port, root: repo }, async (ctx) => {
      const warm = a["no-cache"] ? false : takeCache(distDir);
      console.log(`build → ${distDir}（低優先順序，${warm ? "用上次的編譯快取" : "冷 build，沒有快取"}，log：${buildLog}）…`);
      const t = Date.now();
      const out = fs.openSync(buildLog, "w");
      // 盯著 build（2026-12-13）：輸出檔與 build 資料夾連續 buildStallMin 分鐘沒有新寫入＝卡住，砍自己的行程樹、釋放名額
      const dist = path.join(repo, distDir);
      const watch = [buildLog, dist, path.join(dist, "cache"), path.join(dist, "cache", "turbopack"), path.join(dist, "server"), path.join(dist, "static"), path.join(dist, "diagnostics")];
      let lastNote = 0;
      const r = await runStallWatched([nextBin, "build"], {
        cwd: repo,
        env,
        stdio: ["ignore", out, out],
        stallMs: buildStallMin() * 60_000,
        checkMs: envNum("TEST_BUILD_CHECK_SEC", 30) * 1000,
        progress: () => latestMtime(watch),
        onSpawn: (c) => ctx.update({ buildPid: c.pid, progressAt: Date.now() }),
        onCheck: (c) => {
          // 號碼牌上記最後進度時間（list 標疑似卡住用）；有變才寫
          if (c.progressAt > lastNote) {
            lastNote = c.progressAt;
            ctx.update({ progressAt: c.progressAt });
          }
        },
      });
      const status = r.code;
      fs.closeSync(out);
      giveBackCache(distDir, status === 0 && !a["no-cache"]);
      if (r.stalled) {
        // 卡住的 build 留下的快取可能是壞的（12/02 postcss 事故）：連同這個 worktree 留著的那份一起丟，build 資料夾也刪
        fs.rmSync(cacheHome, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
        fs.rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
        ctx.skipHistory = true;
        console.error(`\n⚠ build 卡住，自動放行名額：${r.stalled}。已砍掉 build 行程樹（pid ${r.pid}）、丟掉 ${distDir} 與這個 worktree 的編譯快取（下次冷 build）。\n  上次輸出：\n${tail(buildLog, 10)}`);
        return false;
      }
      if (status !== 0) {
        ctx.skipHistory = true;
        console.error(`build 失敗（exit ${status}）：\n${tail(buildLog)}`);
        return false;
      }
      // 型別檢查（2026-12-02）：next.config.ts 的測試／部署 build 略過 Next 內建的檢查（TS 6 要 88 秒），改在 build 後用 TS 7 跑（約 2～6 秒），跟 deploy.ps1 同一步
      let tscBin;
      for (const [pkg, rel] of [["@typescript/native", ["bin", "tsc"]], ["typescript", ["bin", "tsc"]]]) {
        try {
          tscBin = path.join(resolveFrom(pkg), ...rel);
          if (fs.existsSync(tscBin)) break;
        } catch {}
        tscBin = undefined;
      }
      if (tscBin) {
        const tscLog = path.join(base, "tsc.log");
        const tout = fs.openSync(tscLog, "w");
        const tscStatus = await runChild([tscBin, "--noEmit", "-p", "tsconfig.deploy.json", "--incremental", "false"], { cwd: repo, env, stdio: ["ignore", tout, tout] });
        fs.closeSync(tout);
        if (tscStatus !== 0) {
          console.error(`型別檢查失敗（tsc exit ${tscStatus}），build 有成功、但不開 server，先修掉型別錯誤：\n${tail(tscLog)}`);
          return false;
        }
      }
      console.log(`build 完成（${Math.round((Date.now() - t) / 1000)} 秒）`);
      return true;
    });
    if (!ok) process.exit(1);
  } else if (!fs.existsSync(path.join(repo, distDir))) {
    throw new Error(`--no-build 但 ${distDir} 不存在，先不加 --no-build 跑一次`);
  }

  // build 完才放掉佔位的 listener，馬上開 server（中間只差幾毫秒，別的 session 搶不到）
  await releasePort(holder);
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
  fs.rmSync(path.join(base, RESERVE), { force: true });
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

/** --changed：依改到的檔案挑 spec。回傳要跑的 spec 路徑；空陣列＝不用跑 */
function changedSpecs(a) {
  const files = changedFiles(repo, typeof a.base === "string" ? a.base : undefined);
  const merge = isMerge(a);
  const r = selectSpecs(files, loadMap(), listSpecs(repo), listTools(repo), { deferAll: !merge });
  console.log(`模式：${merge ? "總機（--merge）" : "工人"}`);
  if (r.deferredAll) console.log("改到 e2e/helpers.ts 或 playwright 設定：整套留給總機合併後跑（--merge），這邊只跑挑得到的 spec＋smoke。");
  console.log(`改到 ${files.length} 個檔案（${r.ignored.length} 個是文件／設定類，不影響 E2E）`);
  if (r.all) return { all: true, specs: [] };
  if (r.specs.length === 0) console.log("沒有需要跑的 E2E（只改文件、技能檔、腳本或單元測試）。");
  else {
    console.log(`挑出 ${r.specs.length} 支 spec：${r.specs.join(", ")}`);
    for (const s of r.specs) console.log(`  ${s}  ←  ${r.reasons[s].slice(0, 2).join("、")}${r.reasons[s].length > 2 ? ` 等 ${r.reasons[s].length} 項` : ""}`);
  }
  const lite = Object.keys(r.env).length > 0;
  if (lite) console.log(`（只因 smoke 被挑到的 spec 用精簡模式：${Object.entries(r.env).map(([k, v]) => `${k}=${v}`).join(" ")}）`);
  return { all: false, specs: r.specs.map((s) => `e2e/${s}.spec.ts`), env: r.env };
}

async function e2e(a) {
  lowerPriority();
  const fakeE2e = Number(process.env.TEST_SERVER_FAKE_E2E) > 0 ? Number(process.env.TEST_SERVER_FAKE_E2E) : 0;
  if (fakeE2e) {
    // 只測排隊與優先順序：E2E 換成一個睡幾秒的子行程（跟真的一樣走 runChild），不需要開著的 server
    process.exitCode = await heavy("e2e", { root: repo, ...(isMerge(a) ? { exclusive: true } : {}) }, async (ctx) => {
      const pct = await sampleCpuPct(300);
      console.log(`[假 e2e] 開始（${fakeE2e} 秒）CPU ${pct}% → worker ${pickWorkers(pct, 3)}`);
      // TEST_E2E_FAKE_GHOST=<秒>：這麼久之後把子行程砍掉並假裝收不到 exit（模擬子行程消失）；TEST_E2E_FAKE_SILENT=1：子行程不輸出（模擬沒進度）
      // TEST_E2E_FAKE_TOTAL=<項數>：子行程照 line reporter 的格式印 [n/N]（看板的進度條用），fakeE2e 秒內平均印完
      const fakeTotal = Number(process.env.TEST_E2E_FAKE_TOTAL) > 0 ? Math.floor(Number(process.env.TEST_E2E_FAKE_TOTAL)) : 0;
      const tick = fakeTotal
        ? `let n=0;const i=setInterval(()=>{n++;console.log('\x1b[1A\x1b[2K['+n+'/${fakeTotal}] [chromium] › e2e/fake.spec.ts:1:1 › 假測試 '+n);if(n>=${fakeTotal})clearInterval(i)},${Math.max(10, Math.floor((fakeE2e * 1000) / fakeTotal))});`
        : `const i=setInterval(()=>console.log('tick'),1000);setTimeout(()=>clearInterval(i),${fakeE2e * 1000});`;
      const noisy = process.env.TEST_E2E_FAKE_SILENT ? "" : tick;
      const prog = progressWriter(ctx);
      const ghost = Number(process.env.TEST_E2E_FAKE_GHOST);
      const r = await runWatched(["-e", `${noisy}setTimeout(()=>{},${fakeE2e * 1000})`], {
        cwd: repo,
        stallMs: stallMin() * 60_000,
        checkMs: checkSec() * 1000,
        onSpawn: (c) => { if (ghost > 0) setTimeout(() => killTree(c.pid), ghost * 1000).unref(); },
        onOutput: prog.onOutput,
      });
      prog.done();
      if (r.stalled) console.error(`E2E 因卡住被中止（名額已釋放）：${r.stalled}`);
      return r.code;
    }, { recordHistory: !!process.env.TEST_QUEUE_DIR });
    return;
  }
  let targets = a._;
  let extraEnv = {};
  if (a["last-failed"]) {
    // Playwright 找不到 .last-run.json 時不會報錯，而是「整套照跑」（合併模式 10 分鐘以上）；這裡先擋。
    // 單獨重跑一支 spec 也會覆蓋這個檔（那支全過＝失敗清單變空），所以修完先跑 --last-failed，再單獨重跑別的
    const lastRun = path.join(repo, "test-results", ".last-run.json");
    let failed;
    try {
      failed = JSON.parse(fs.readFileSync(lastRun, "utf8")).failedTests;
    } catch {
      console.error(`找不到上一輪的結果（${path.relative(repo, lastRun)}）：--last-failed 不跑（不然會變成整套重跑）`);
      process.exitCode = 2;
      return;
    }
    if (!Array.isArray(failed) || failed.length === 0) {
      console.log("上一輪沒有失敗的測試，不用重跑。");
      return;
    }
    console.log(`只重跑上一輪失敗的 ${failed.length} 項`);
  }
  if (a.changed) {
    const c = changedSpecs(a);
    if (c.all) console.log("改到 e2e/helpers.ts 或 playwright 設定：所有 spec 都會用到，跑整套（總機模式）。");
    else {
      if (c.specs.length === 0) return;
      targets = [...new Set([...targets, ...c.specs])];
      extraEnv = c.env;
    }
  }
  // 掃整份 sitemap 的 spec 平常只掃抽樣＋這批改到的頁（e2e/sitemap-scan.ts）；全域樣式／layout／共用元件有改、或 --full 就每頁都掃
  // 改到 src/features/** 的元件：沿 import 找用到它的頁（2026-12-12 JaOutfitGuide 事故：元件對不到路由，全站掃描漏掃，見 scripts/lib/import-graph.js）
  const sitemap = a.full ? null : loadSitemapPaths(repo);
  const scan = scanScope(changedFiles(repo, typeof a.base === "string" ? a.base : undefined), loadMap(), {
    quick: !isMerge(a),
    importers: a.full ? undefined : buildImporters(repo),
    sitemap: sitemap?.paths ?? null,
  });
  for (const x of scan.affected ?? []) {
    const shown = x.routes.slice(0, 6).join("、") + (x.routes.length > 6 ? ` …共 ${x.routes.length} 個路由` : "");
    console.log(`元件 ${x.file} → 加掃 ${x.pages ?? "?"} 頁（路由 ${shown}）`);
  }
  if (scan.affected?.length && !sitemap) console.log("（找不到 build 出來的 sitemap.xml.body，頁數不明：用路由前綴、以路由檔數估上限）");
  if (scan.capped) console.log(`${scan.capWhy}：${isMerge(a) ? "改用全站掃描" : "工人不加掃這些頁，留給總機 --merge 全站掃描"}`);
  if (scan.deferred && scan.deferred !== scan.capWhy) console.log(`全站掃描留給總機：這批改到 ${scan.deferred}（影響每一頁），工人只掃抽樣＋改到的頁；合併後由總機 --merge 全掃`);
  if (a.full || scan.full) {
    // 2026-12-17：總機 --merge 自動升級的全站掃描改按模板抽樣（template，約 335 頁）；sitemap 1565 頁逐頁掃每片超過 600～900 秒逾時。--full 照舊每一頁，每晚 nightly-scan 也是每一頁
    const tpl = !a.full && isMerge(a);
    console.log(`全站掃描（csp、a11y-sitemap、overflow-320）：${tpl ? "每個模板抽 10 頁、單獨的頁全掃（逐頁全掃每晚跑，要現在全掃加 --full）" : "每一頁都掃"}（${a.full ? "--full" : scan.capped ? scan.capWhy : `改到 ${scan.why}，影響每一頁`}）`);
    extraEnv = { ...extraEnv, E2E_SCAN_MODE: tpl ? "template" : "full" };
    // 2026-12-08 修：以前只設 E2E_SCAN_MODE，沒被規則挑到的掃描 spec 根本沒跑（首頁改版那批印了「每一頁都掃」卻 0 項掃描）
    if (a.changed && targets.length > 0) targets = [...new Set([...targets, ...SCAN_SPECS.map((n) => `e2e/${n}.spec.ts`)])];
  } else {
    const listed = scan.routes.length > 12 ? `${scan.routes.slice(0, 12).join("、")} …共 ${scan.routes.length} 筆` : scan.routes.join("、");
    console.log(`全站掃描（csp、a11y-sitemap、overflow-320）：抽樣＋這批改到的頁${scan.routes.length ? `（${listed}）` : ""}；完整掃描每晚跑／總機 --merge 跑，要現在全掃加 --full`);
    extraEnv = { ...extraEnv, E2E_SCAN_MODE: "quick", E2E_SCAN_ROUTES: scan.routes.join(",") };
  }
  if (a.list) return; // --list：只印要跑哪些 spec 跟掃描模式
  const [s] = mine(a);
  if (!s || !alive(s.pid)) throw new Error("找不到自己開著的測試 server：先 node scripts/test-server.js start");
  const cfg = path.join(repo, `playwright.local-${s.port}.config.ts`);
  try {
    const cli = path.join(resolveFrom("@playwright/test"), "cli.js");
    // 失敗的 E2E 也記進歷史：花的時間一樣是別人要等的時間
    // 總機合併模式的完整 E2E 優先：在跑的剩 ≤1 台就開始；它在跑時旁邊最多再 1 台（下限兩台，12/08）
    if (isMerge(a)) console.log("總機模式：這輪 E2E 優先（在跑的剩 1 台就開始，跑的時候旁邊最多再開 1 台工人的）");
    process.exitCode = await heavy("e2e", { port: s.port, root: repo, ...(isMerge(a) ? { exclusive: true } : {}) }, async (ctx) => {
      // 拿到名額後才量 CPU（排隊等了多久都不影響）：忙的時候 Playwright worker 從 5 降成 1～2；TEST_E2E_WORKERS 可強制指定
      // 預設 5（2026-12-02：base config 的 3 是 CI 跑 next dev 時量的；對 production build 測，實測 3→5.7 分、5→3.8 分、6→3.7 分整套）
      // 總機合併（優先，旁邊最多 1 台）用 8（2026-12-08：同樣全站掃描，5 worker 688 項 16.9 分 → 10 worker 694 項 10.8 分，
      // 但 10 有 1 項 /en 水合超過 5 秒的負載型失敗，單獨重跑就過；取 8 折衷）。工人 E2E 照舊 5（同時最多 3 台）
      const base = isMerge(a) ? 8 : 5;
      let workers = base;
      const forced = Number(process.env.TEST_E2E_WORKERS);
      if (forced > 0) workers = forced;
      else {
        // 開跑瞬間的 CPU 尖峰（旁邊剛好有 build）不該拖低整輪：偏忙先等最多 60 秒重量，build 造成的不降；原因寫進 log（12/08 實例見 cpu-load.js）
        const label = (t) => `:${t.port ?? "?"}`;
        const r = await settleWorkers({
          base,
          sampleMs: Number(process.env.TEST_CPU_SAMPLE_MS) || 3000,
          waitMs: Number(process.env.TEST_CPU_SETTLE_MS) >= 0 && process.env.TEST_CPU_SETTLE_MS ? Number(process.env.TEST_CPU_SETTLE_MS) : 60_000,
          others: () => ({
            builds: queue.tickets("build").filter((t) => t.startedAt && t.pid !== process.pid).map(label),
            e2es: queue.tickets("e2e").filter((t) => t.startedAt && t.pid !== process.pid).map(label),
          }),
          log: (m) => console.log(m),
        });
        workers = r.workers;
        if (r.waitedMs > 0 && !r.reason) console.log(`CPU 等了 ${Math.round(r.waitedMs / 1000)} 秒降到 ${r.cpuPct}%，worker 維持 ${base}`);
        else if (r.reason) console.log(`${r.reason}${workers < base ? `：E2E 的 Playwright worker 從 ${base} 降成 ${workers}` : `（worker 維持 ${base}）`}`);
      }
      // trace 預設關掉：base config 是 retain-on-failure，每個測試都在錄、通過的再丟掉，要多花時間；看失敗細節設 TEST_E2E_TRACE=1，或單獨重跑那一支
      fs.writeFileSync(
        cfg,
        `import base from "./playwright.config";
export default { ...base, workers: ${workers}, use: { ...base.use, ${process.env.TEST_E2E_TRACE ? "" : 'trace: "off", '}baseURL: "http://localhost:${s.port}" }, webServer: undefined };
`,
      );
      const prog = progressWriter(ctx);
      // --last-failed：只重跑上一輪失敗的（Playwright 記在 test-results/.last-run.json）。修完失敗不必整套重跑（2026-12-08，使用者：「合併速度可以快一點嗎」）
      const r = await runWatched([cli, "test", "-c", cfg, `--reporter=${process.env.TEST_E2E_REPORTER || "line"}`, ...(a["last-failed"] ? ["--last-failed"] : []), ...targets], {
        cwd: repo,
        env: { ...process.env, ...extraEnv },
        port: s.port,
        stallMs: stallMin() * 60_000,
        checkMs: checkSec() * 1000,
        onOutput: prog.onOutput,
      });
      prog.done();
      if (r.stalled) console.error(`E2E 因卡住被中止（名額已釋放）：${r.stalled}`);
      return r.code;
    });
  } finally {
    fs.rmSync(cfg, { force: true });
  }
}

async function stopOne(s, a) {
  // 殺 server「之前」先放「正在停」的標記：port 空出來的那一刻，別人的 start 也不會挑到這個 port
  markStopping(s.base);
  if (alive(s.pid)) {
    try {
      process.kill(s.pid);
    } catch {
      // 已經結束
    }
  }
  for (let i = 0; i < 20 && !(await portFree(s.port)); i++) await sleep(500);
  const free = await portFree(s.port);
  // 刪資料夾前再確認一次還是要停的那一台（state.json／reserve.json 的 pid）：換人了、讀不到都不刪
  let removed = false;
  try {
    const r = removeIfOwned(s.base, s.pid);
    removed = r.removed;
    if (!r.removed) console.log(`${s.port} 已被新的測試站接手，不刪它的資料夾（現在登記的是 pid ${r.owner ?? "（讀不到）"}，要停的是 pid ${s.pid}）`);
  } catch (e) {
    console.warn(`刪不掉 ${s.base}：${e.message}`);
  }
  // build 資料夾一個 300～800MB：預設一起刪（--keep-build 留著，下次可以 --no-build）。
  // 資料夾換人了就不刪：接手的如果是同一個 worktree，用的是同一個 .next-test-<port>
  const dist = a["keep-build"] || !removed ? null : path.join(s.root, s.distDir);
  if (dist) {
    try {
      fs.rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    } catch (e) {
      console.warn(`刪不掉 ${dist}：${e.message}`);
    }
  }
  console.log(`${free ? "✓ 已關" : "⚠ 還沒關掉"} :${s.port}（pid ${s.pid}）`);
}

/** 某個 pid 的命令列（Windows）。查不到回 null */
function cmdlineOf(pid) {
  if (process.platform !== "win32") return null;
  try {
    const out = require("node:child_process").execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`],
      { encoding: "utf8", timeout: 10_000, windowsHide: true },
    );
    return out.trim() || null;
  } catch {
    return null;
  }
}

/**
 * 名額表／佔位登記裡的條目（2026-12-13）：build 中或排隊中的 start、跑著的 E2E 沒有 state.json（server 還沒開），以前 stop 回「不是用這支開的」、停不掉。
 * 這裡找「牌子或佔位登記上有這個 port」（沒給 port＝root 是這個資料夾）的條目；不含已經有 state.json 的（那些走 stopOne）
 * @returns {{ port: number | null, pid: number, root: string | null, kind: string, file?: string }[]}
 */
function registeredEntries(a, skipPorts) {
  const out = [];
  const want = a.port ? Number(a.port) : null;
  const take = (e) => {
    if (e.pid === process.pid || skipPorts.has(e.port)) return;
    if (want !== null ? e.port !== want : !(e.root && path.resolve(e.root) === path.resolve(repo))) return;
    if (out.some((x) => x.pid === e.pid)) return;
    out.push(e);
  };
  for (const kind of ["build", "e2e"]) for (const t of queue.tickets(kind)) take({ port: t.port ?? null, pid: t.pid, root: t.root ?? null, kind, file: t.file, buildPid: t.buildPid });
  for (const r of readReservations(registry)) take({ port: r.port, pid: r.pid, root: null, kind: "reserve" });
  return out;
}

/** 清掉一個登記的條目：確認命令列是 test-server.js 才砍（砍整棵樹＝它底下的 next build／postcss／Playwright 一起），再刪牌子、資料夾、build 快取 */
async function stopRegistered(e) {
  if (alive(e.pid)) {
    const cmd = cmdlineOf(e.pid);
    if (!cmd || !/test-server\.js/.test(cmd)) {
      console.log(`⚠ 不砍 pid ${e.pid}：${cmd ? "命令列不是 test-server.js" : "查不到命令列"}（登記是 :${e.port ?? "?"} 的 ${e.kind}，pid 可能被別的程式重用）。確認後用 Stop-Process -Id ${e.pid}`);
      return;
    }
    killTree(e.pid);
    console.log(`✓ 已砍 pid ${e.pid} 那棵行程樹（:${e.port ?? "?"} 的 ${e.kind}${e.root ? `，${path.basename(e.root)}` : ""}）`);
  } else console.log(`pid ${e.pid} 已經不在了，清登記（:${e.port ?? "?"} 的 ${e.kind}）`);
  if (e.file) fs.rmSync(e.file, { force: true }); // 放掉名額
  if (e.port) {
    const base = path.join(registry, String(e.port));
    markStopping(base);
    try {
      removeIfOwned(base, e.pid);
    } catch (err) {
      console.warn(`刪不掉 ${base}：${err.message}`);
    }
    await releasePortFile(e.port);
  }
  // 卡住的 build 留下的快取可能是壞的：build 資料夾跟這個 worktree 留著的快取一起丟
  const root = e.root ?? repo;
  if (e.port && e.kind === "build") {
    for (const d of [path.join(root, `.next-test-${e.port}`), path.join(root, ".next-test-cache")]) {
      try {
        fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
      } catch (err) {
        console.warn(`刪不掉 ${d}：${err.message}`);
      }
    }
  }
}
/** 佔位用的 listener 是 start 行程自己開的，砍掉它就沒了；這裡只確認 port 真的空出來（最多等 5 秒） */
async function releasePortFile(port) {
  for (let i = 0; i < 10 && !(await portFree(port)); i++) await sleep(500);
}

async function stop(a) {
  const list = mine(a);
  for (const s of list) await stopOne(s, a);
  const reg = registeredEntries(a, new Set(list.map((s) => s.port)));
  for (const e of reg) await stopRegistered(e);
  if (list.length === 0 && reg.length === 0) console.log(a.port ? `${a.port} 不是用這支開的（名額表、佔位登記裡也沒有，或已經關了）` : "這個資料夾沒有開著的測試 server");
}

async function list() {
  const states = readStates();
  const reserved = readReservations(registry);
  if (states.length === 0 && reserved.length === 0) console.log("沒有測試 server");
  for (const s of states.toSorted((x, y) => x.port - y.port)) {
    const min = Math.round((Date.now() - s.startedAt) / 60_000);
    console.log(`:${s.port}  ${alive(s.pid) ? "執行中" : "已結束"}  pid ${s.pid}  開了 ${min} 分鐘（${s.ttlMin} 分鐘自動關）  ${s.root}`);
  }
  for (const r of reserved) console.log(`:${r.port}  排隊／build 中（還沒開 server）  test-server pid ${r.pid}  ${Math.round((Date.now() - r.at) / 60_000)} 分鐘前開始`);
  // 排隊號碼牌上也有 port＋pid（build 中的 start 行程佔著 port）：一起算登記過的
  const tickets = ["build", "e2e"].flatMap((k) => queue.tickets(k)).filter((t) => t.port && t.pid).map((t) => ({ port: t.port, pid: t.pid }));
  listOrphans([...states.filter((s) => alive(s.pid)), ...reserved, ...tickets]);
  // 排隊中的 build／E2E（開著的 server 不佔名額，不在這裡）
  const dur = (ms) => (ms < 120_000 ? `${Math.round(ms / 1000)} 秒` : `${Math.round(ms / 60_000)} 分鐘`);
  const ago = (t) => dur(Date.now() - t);
  for (const kind of ["build", "e2e"]) {
    const q = queue.status(kind);
    if (q.running.length === 0 && q.waiting.length === 0) continue;
    // list 是一次性的：取樣 1 秒（不阻塞的 meter 剛建好量不到）
    const cap = q.basis ? `同時最多 ${q.slots} 台（${q.basis}），現在 CPU ${await sampleCpuPct(1000)}%、可用記憶體 ${freeGbNow()} GB` : `同時 ${q.slots} 台`;
    console.log(`\n${kind}（${cap}，平常一次約 ${dur(q.typicalMs)}）${deploying() ? "　⚠ 正式站正在部署，新的先等" : ""}`);
    for (const t of q.running) {
      const p = t.progress && t.progress.total > 0 ? `  ${t.progress.done}/${t.progress.total}` : "";
      // 疑似卡住（2026-12-13）：build 用 buildStallMin、E2E 用 stallMin 當門檻，最後進度時間超過就標出來，並說怎麼清
      const sus = suspectStuck(t, Date.now(), (kind === "build" ? buildStallMin() : stallMin()) * 60_000);
      const flag = sus.stuck ? `  ⚠ 疑似卡住（${ago(Date.now() - sus.idleMs)}沒有進度；清掉：node scripts/test-server.js stop --port ${t.port ?? "<port>"}）` : "";
      console.log(`  跑   :${t.port ?? "?"}  pid ${t.pid}  已跑 ${ago(t.startedAt)}${p}${t.exclusive ? "  總機優先" : ""}${flag}  ${t.root ?? ""}`);
    }
    q.waiting.forEach((t, i) => console.log(`  排 ${i + 1} :${t.port ?? "?"}  pid ${t.pid}  已等 ${ago(t.enqueuedAt)}${t.exclusive ? "  總機優先" : ""}${t.wait ? `  （${t.wait}）` : ""}  ${t.root ?? ""}`));
  }
}

/**
 * 孤兒（2026-12-07）：在聽 3200～3299、但沒有登記的（例如 pid 49988 從 03:24 起一直佔著 :3203，list 卻看不到）。
 * 只列出來、不砍：可能是別人手動開的、或另一個工具。要關先確認是什麼，再用 Stop-Process -Id <pid>（不要按名稱砍 node.exe）
 * @param {{ port: number, pid: number }[]} registered
 */
function listOrphans(registered) {
  if (process.platform !== "win32") return;
  const cp = require("node:child_process");
  let text = "";
  try {
    text = cp.execFileSync("netstat", ["-ano", "-p", "TCP"], { encoding: "utf8", windowsHide: true });
  } catch {
    return;
  }
  const orphans = findOrphans(parseListeners(text, PORT_MIN, PORT_MAX), registered);
  if (orphans.length === 0) return;
  // 行程名稱、開始時間：一次問完（PowerShell 約 0.5 秒，只有真的有孤兒才問）
  /** @type {Map<number, string>} */
  const info = new Map();
  try {
    const ids = [...new Set(orphans.map((o) => o.pid))].join(",");
    const ps = `Get-Process -Id ${ids} -ErrorAction SilentlyContinue | ForEach-Object { '{0}|{1}|{2:MM-dd HH:mm}' -f $_.Id, $_.ProcessName, $_.StartTime }`;
    const out = cp.execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { encoding: "utf8", windowsHide: true, timeout: 10_000 });
    for (const line of out.split(/\r?\n/)) {
      const [id, name, at] = line.trim().split("|");
      if (id && name) info.set(Number(id), `${name}，從 ${at} 起`);
    }
  } catch {
    // 查不到名稱就只印 pid
  }
  console.log("\n⚠ 孤兒（在聽 3200～3299、但沒有登記；只列出來，沒有關）");
  for (const o of orphans) {
    const why = o.registeredPid ? `登記的是 pid ${o.registeredPid}` : "沒有登記";
    console.log(`  :${o.port}  pid ${o.pid}（${info.get(o.pid) ?? "查不到行程"}）  ${why}`);
  }
  console.log("  確認是誰開的再處理：Get-Process -Id <pid> | Format-List *；要關用 Stop-Process -Id <pid>（不要按名稱砍 node.exe）");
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
  void (async () => {
    try {
      await run();
    } catch (e) {
      console.error(e instanceof Error ? e.message : e);
      // 要真的結束：start 一開頭就開了佔 port 的 listener（holder），只設 exitCode 的話事件迴圈還活著，
      // 行程永遠不會退出、port 一直被佔，呼叫端的 `start --no-build || start` 也等不到失敗（2026-12-12 卡了 3 個殭屍 3 小時）
      process.exit(1);
    }
  })();
}

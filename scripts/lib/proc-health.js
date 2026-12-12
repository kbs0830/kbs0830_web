// @ts-check
// 程序健康紀錄（2026-12-13）：前門（server.js）與每個 Next worker（next-worker.js）各自寫 logs/health/YYYY-MM-DD.jsonl。CommonJS。
// 跟 logs/host/（整台主機的 CPU、RAM、GPU）互補：這裡是「node 程序本身」——記憶體、event loop 卡多久、開著多少 handle、活多久。
//   - 每分鐘一行 ev:"min"：rss／heap／ext（MB）、elu＝event loop 延遲 p50／p99／max（ms，monitorEventLoopDelay）、util＝event loop 忙碌比例、
//     handles＝getActiveResourcesInfo() 的數量（連線、計時器、檔案…一直漲＝漏）、up（秒）、log 寫手自己的丟棄／寫失敗數，再加呼叫端給的欄位（extra）
//   - ev:"start"：pid、node 版本、角色、槽；前門另外比對上一次的狀態檔，看得出上次是「乾淨結束（原因）」還是「被砍掉（最後活著的時間）」
//     ——Task Scheduler 的 Stop 是直接 TerminateProcess，程序自己寫不了 exit，只能靠這個事後判斷
//   - ev:"exit"：code＋原因（setExitReason 先設：SIGTERM、TTL、shutdown、disconnect、fatal…）
//   - ev:"uncaught"／ev:"rejection"：含 stack（遮蔽過）
// 寫入走 jsonl-log（批次、非同步、失敗不丟例外）。

const fs = require("node:fs");
const path = require("node:path");
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");
const { createJsonlLog } = require("./jsonl-log");
const { redactText } = require("./log-redact");

const MB = (/** @type {number} */ n) => Math.round((n / 1048576) * 10) / 10;
const ms = (/** @type {number} */ ns) => Math.round((ns / 1e6) * 10) / 10;

/** @param {string} logsDir */
const healthLogger = (logsDir) => createJsonlLog({ dir: path.join(logsDir, "health"), keepDays: 14, maxDayBytes: 10 * 1024 * 1024, maxTotalBytes: 30 * 1024 * 1024 });

/**
 * @param {{
 *   role: "frontdoor" | "next",
 *   logsDir: string,
 *   slot?: string,
 *   port?: number,
 *   intervalMs?: number,
 *   extra?: () => Record<string, unknown>,
 *   stateFile?: string,
 *   logger?: ReturnType<typeof createJsonlLog>,
 * }} o
 */
function startProcHealth(o) {
  const logger = o.logger ?? healthLogger(o.logsDir);
  const base = { ev: "", role: o.role, pid: process.pid, ...(o.slot ? { slot: o.slot } : {}), ...(o.port ? { port: o.port } : {}) };
  let exitReason = "";
  const h = monitorEventLoopDelay({ resolution: 20 });
  h.enable();
  let lastElu = performance.eventLoopUtilization();

  /** @param {string} ev @param {Record<string, unknown>} [fields] */
  const event = (ev, fields = {}) => logger.write({ ...base, ev, ...fields });

  // 上一次是怎麼結束的（只有給了 stateFile 的前門才看）
  /** @type {Record<string, unknown>} */
  let prev = {};
  if (o.stateFile) {
    try {
      const s = JSON.parse(fs.readFileSync(o.stateFile, "utf8"));
      prev = s.exit
        ? { prev: { pid: s.pid, clean: true, reason: s.exit, at: s.t } }
        : { prev: { pid: s.pid, clean: false, lastSeen: s.t, note: "沒有 exit 紀錄：被砍掉（排程停止／當機／斷電）" } };
    } catch {}
  }
  const writeState = (/** @type {string} */ exit = "") => {
    if (!o.stateFile) return;
    try {
      fs.mkdirSync(path.dirname(o.stateFile), { recursive: true });
      fs.writeFileSync(o.stateFile, JSON.stringify({ pid: process.pid, t: new Date().toISOString(), ...(exit ? { exit } : {}) }));
    } catch {}
  };
  event("start", { node: process.version, ...prev });
  writeState();

  function sample() {
    const m = process.memoryUsage();
    const elu = performance.eventLoopUtilization(lastElu);
    lastElu = performance.eventLoopUtilization();
    let handles = -1;
    try {
      handles = process.getActiveResourcesInfo().length;
    } catch {}
    const st = logger.stats();
    /** @type {Record<string, unknown>} */
    let extra = {};
    try {
      extra = o.extra ? o.extra() : {};
    } catch {}
    event("min", {
      rss: MB(m.rss),
      heap: MB(m.heapUsed),
      heapTotal: MB(m.heapTotal),
      ext: MB(m.external),
      ab: MB(m.arrayBuffers),
      elu: { p50: ms(h.percentile(50)), p99: ms(h.percentile(99)), max: ms(h.max) },
      util: Math.round(elu.utilization * 1000) / 1000,
      handles,
      up: Math.round(process.uptime()),
      ...(st.dropped || st.writeErrors ? { logDropped: st.dropped, logWriteErrors: st.writeErrors } : {}),
      ...extra,
    });
    h.reset();
    writeState();
  }
  const timer = setInterval(sample, o.intervalMs ?? 60_000);
  timer.unref();

  process.on("uncaughtException", (err) => event("uncaught", { err: redactText(err && err.stack ? err.stack : err, 4000) }));
  process.on("unhandledRejection", (err) =>
    event("rejection", { err: redactText(err instanceof Error && err.stack ? err.stack : err, 4000) }),
  );
  process.on("exit", (code) => {
    event("exit", { code, reason: exitReason || (code === 0 ? "exit(0)" : "exit"), up: Math.round(process.uptime()) });
    logger.flushSync();
    writeState(exitReason || `code ${code}`);
  });

  return {
    /** 結束前先講原因（exit 事件裡會寫進去） @param {string} r */
    setExitReason: (r) => {
      exitReason ||= r;
    },
    event,
    sample,
    logger,
    stop: () => {
      clearInterval(timer);
      h.disable();
    },
  };
}

module.exports = { startProcHealth, healthLogger };

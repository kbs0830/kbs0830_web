// 一個槽的 Next server（TODO U1，2026-12-01）：由 scripts/server.js（前門）用 child_process.fork 開，不要自己直接跑。
// 只聽 127.0.0.1 的隨機 port，開好之後用 IPC 告訴前門 port；請求 log、訪客統計、維修模式都在前門做，這裡只跑 Next。
//
// 生命週期綁在前門身上：前門結束（Stop-ScheduledTask、watchdog 重啟、測試 server 被 kill）IPC 管道就斷，這裡收到 disconnect 馬上結束。
// 所以就算工作排程器只砍得到前門那個 node.exe，也不會留下孤兒 Next 佔記憶體、鎖住 node_modules 的 .node 檔（pnpm install 要停站就是為了這個）。
// 2026-07 全白頁面那次的問題是「wrapper 開子行程、子行程佔著對外的 port 不放」：這裡的子行程不碰對外的 port，也不會比前門活得久。
"use strict";

process.env.NODE_ENV = "production";

const http = require("node:http");
const os = require("node:os");

if (typeof process.send !== "function") {
  console.error("next-worker.js 要由 scripts/server.js 開（需要 IPC），不能直接執行");
  process.exit(1);
}

const slot = process.env.KBS_WORKER_SLOT || process.env.NEXT_DIST_DIR || ".next";
const tag = `[next ${slot} pid ${process.pid}]`;
function log(line) {
  try {
    process.send({ type: "log", line: `${tag} ${line}` });
  } catch {
    // 前門已經不在了：下面的 disconnect 會讓這個 process 結束
  }
}

// 程序健康（2026-12-13，lib/proc-health.js）：每分鐘記憶體、event loop 延遲、handle 數，加上啟動／結束原因／未處理的例外，寫 logs/health/。
// LOGS_DIR 是前門傳下來的（測試站是它自己的暫存資料夾）
const path = require("node:path");
const { startProcHealth } = require("./lib/proc-health");
const health = startProcHealth({ role: "next", slot, logsDir: process.env.LOGS_DIR || path.join(process.cwd(), "logs") });

// 前門斷線＝自己也該結束（見檔案開頭）
process.on("disconnect", () => {
  health.setExitReason("disconnect（前門不在了）");
  process.exit(0);
});

// Windows 的子行程不會繼承「高於正常」：前門是正式站（3000）才會帶這個變數
if (process.env.KBS_WORKER_PRIORITY === "above_normal") {
  try {
    os.setPriority(os.constants.priority.PRIORITY_ABOVE_NORMAL);
  } catch (e) {
    log(`[WARN] 調不了 CPU 優先順序：${e && e.message}`);
  }
}

const next = require("next");
// cwd 已經由前門設成這個槽的 appDir（.live 或正式站資料夾本身）；NEXT_DIST_DIR 是槽的資料夾名（next.config.ts 讀）
const app = next({ dev: false, dir: process.cwd() });
const handle = app.getRequestHandler();

let server;
app
  .prepare()
  .then(() => {
    // oxlint-disable-next-line typescript/no-misused-promises -- 處理函式整段包在 try/catch 裡，不會有未處理的 rejection
    server = http.createServer(async (req, res) => {
      try {
        await handle(req, res);
      } catch (err) {
        log(`ERROR ${req.method} ${req.url} ${err && err.stack ? err.stack : err}`);
        res.statusCode = 500;
        res.end("Internal Server Error");
      }
    });
    // 前門跟這裡之間是 keep-alive 連線池：閒置連線留久一點，前門的 agent 照 Keep-Alive: timeout 提示會先放掉，
    // 不會剛好拿到這邊剛關掉的連線（ECONNRESET）
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 70_000;
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      process.send({ type: "ready", port });
    });

    setInterval(() => {
      const m = process.memoryUsage();
      const mb = (n) => (n / 1048576).toFixed(1);
      log(
        `MEM rss=${mb(m.rss)}MB heapUsed=${mb(m.heapUsed)}MB external=${mb(m.external)}MB arrayBuffers=${mb(m.arrayBuffers)}MB uptime=${(process.uptime() / 3600).toFixed(1)}h`,
      );
    }, 30 * 60 * 1000).unref();
  })
  .catch((err) => {
    log(`FATAL startup error: ${err && err.stack ? err.stack : err}`);
    health.setExitReason(`fatal startup: ${err && err.message ? err.message : err}`);
    process.exit(1);
  });

// 前門叫退休：不收新連線、等手上的請求做完（前門已經先等過 in-flight 歸零），最多 10 秒
process.on("message", (msg) => {
  if (!msg || msg.type !== "shutdown") return;
  health.setExitReason("shutdown（前門叫退休）");
  setTimeout(() => process.exit(0), 10_000).unref();
  if (!server) return process.exit(0);
  server.close(() => process.exit(0));
  server.closeIdleConnections();
});

process.on("uncaughtException", (err) => log(`UNCAUGHT EXCEPTION: ${err && err.stack ? err.stack : err}`));
process.on("unhandledRejection", (err) => log(`UNHANDLED REJECTION: ${err && err.stack ? err.stack : err}`));

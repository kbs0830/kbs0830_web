// @ts-check
// Node 診斷報告（2026-12-13）：12/13 03:28 上線中的 Next worker 以 exit 3221225477（0xC0000005，存取違規）死掉、原因不明，
// 下次再死要有證據。CommonJS。
//
// 前門 fork worker 時帶 workerReportArgs() 的選項；前門自己（排程直接跑，命令列改不了）用 applyToSelf() 從程式裡開同一套。
// 報告寫在 logs/node-reports/，檔名是 Node 預設的 report.YYYYMMDD.HHMMSS.<pid>.0.<序號>.json（已經帶時間和 pid，不另外指定 --report-filename：
// 指定的話每次都是同一個檔名、會互相蓋掉）。
//
// 在 Node 26.15、這台 Windows 桌機實測（2026-12-13，scratchpad 用 node:ffi 讀位址 16 造出真的 0xC0000005）：
//   --report-on-fatalerror      有用：V8 記憶體不足（OOM）、Node 內部 fatal error 會寫報告（含 JS／原生 stack、heap、libuv handle）
//   --report-uncaught-exception 只在「沒有任何 uncaughtException 處理器」時寫：worker 跟前門檔案最後都裝了處理器，
//                               所以只抓得到「裝上處理器之前」（require("next") 那段）丟出來的例外。留著，成本是零
//   ✗ 存取違規（0xC0000005）這種原生崩潰 Node 不寫報告——作業系統直接結束行程，Node 沒有機會跑任何程式。
//     Windows 事件檢視器也不會有「應用程式錯誤 1000」：libuv 啟動時 SetErrorMode 帶了 SEM_NOGPFAULTERRORBOX（實測 GetErrorMode()=0x8003），
//     WER 不會介入——12/13 那次「Windows 事件沒有對應的當機紀錄」就是這個原因。要抓原生崩潰得靠 WER LocalDumps 或 procdump（要使用者決定，見 kbs-ops）
//   --report-signal／--report-on-signal：Windows 不支援
//   --report-exclude-env：報告不放環境變數——前門把 .env.local 的金鑰載入 process.env，worker 繼承，不排除的話金鑰會寫進報告
//   --report-exclude-network：不列網路介面（不用在崩潰當下做 DNS 反查）
// 輪替：前門啟動時、每次 worker 結束後只留最新 KEEP 份（報告一份約 10～60KB，主要是怕 OOM 迴圈重開時一直寫）。

const fs = require("node:fs");
const path = require("node:path");

const KEEP = 10;
const REPORT_RE = /^report\.\d{8}\.\d{6}\.(\d+)\.\d+\.\d+\.json$/;

/** @param {string} logsDir */
const reportDirOf = (logsDir) => path.join(logsDir, "node-reports");

/** worker（fork 的 execArgv）要帶的選項 @param {string} dir */
function workerReportArgs(dir) {
  return [
    "--report-on-fatalerror",
    "--report-uncaught-exception",
    `--report-directory=${dir}`,
    "--report-exclude-env",
    "--report-exclude-network",
  ];
}

/** 前門自己：同一套設定，從程式裡開（server.js 是 Task Scheduler 直接跑的，命令列不能改） @param {string} dir */
function applyToSelf(dir) {
  // excludeNetwork 執行期有（Node 26 實測），@types/node 還沒列
  const r = /** @type {NodeJS.ProcessReport & { excludeNetwork: boolean }} */ (process.report);
  r.directory = dir;
  r.reportOnFatalError = true;
  r.reportOnUncaughtException = true;
  r.excludeEnv = true;
  r.excludeNetwork = true;
}

/** 列出資料夾裡的報告（新→舊） @param {string} dir */
function listReports(dir) {
  /** @type {{ file: string, name: string, pid: number, mtimeMs: number }[]} */
  const out = [];
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const m = name.match(REPORT_RE);
    if (!m) continue;
    const file = path.join(dir, name);
    try {
      out.push({ file, name, pid: Number(m[1]), mtimeMs: fs.statSync(file).mtimeMs });
    } catch {}
  }
  // 同一秒的用檔名排（檔名開頭就是時間）
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs || (a.name < b.name ? 1 : -1));
}

/** 只留最新 keep 份，回傳刪掉的檔名 @param {string} dir @param {number} [keep] */
function pruneReports(dir, keep = KEEP) {
  const removed = [];
  for (const r of listReports(dir).slice(keep)) {
    try {
      fs.unlinkSync(r.file);
      removed.push(r.name);
    } catch {}
  }
  return removed;
}

/** 某個 pid 留下的報告（新→舊） @param {string} dir @param {number} pid */
const findReports = (dir, pid) => listReports(dir).filter((r) => r.pid === pid);

/**
 * worker 非 0 結束時寫進 server.log 的那一行：有報告給路徑，沒有就說為什麼沒有、去哪裡找線索
 * @param {{ dir: string, pid: number, code: number | string | null, slot: string, healthDir?: string }} o
 */
function describeExit({ dir, pid, code, slot, healthDir }) {
  const found = findReports(dir, pid);
  if (found.length) return `[front-door] ${slot}（pid ${pid}，exit ${code}）的 Node 診斷報告：${found.map((r) => r.file).join("、")}`;
  const hex = typeof code === "number" && code > 0xffff ? `（0x${code.toString(16).toUpperCase()}）` : "";
  const native = code === 3221225477 ? "存取違規這種原生崩潰 Node 不寫報告，Windows 事件也不會記（libuv 關掉了 WER）；" : "";
  return `[front-door] ${slot}（pid ${pid}，exit ${code}${hex}）沒有 Node 診斷報告（${dir}）：${native}最後的記憶體／handle 看 ${healthDir || "logs/health/"} 裡 pid ${pid} 的 ev:"min"`;
}

module.exports = { KEEP, reportDirOf, workerReportArgs, applyToSelf, listReports, pruneReports, findReports, describeExit };

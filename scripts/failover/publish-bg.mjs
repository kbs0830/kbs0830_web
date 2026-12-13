// deploy.ps1 部署成功後在背景跑的備援發佈（2026-12-13，A2 第二段）：包一層 publish-azure.mjs，負責
//   - log：輸出逐行加台灣時間寫進 <repo>/logs/failover-publish.log（超過 2 MB 輪替，留 3 份），結束時寫一行結果（完成／略過／失敗＋exit code）
//   - 鎖：<repo>/data/failover-publish.lock。上一次還在傳（131 MB 第一次全傳要幾分鐘），下一次部署又叫起來 → 直接略過，不會兩個一起傳
//   - 狀態檔：FAILOVER_STATE=<repo>/data/failover-publish.json 傳給 publish-azure.mjs（從 .live 執行時它自己找不到正式站的 data/，
//     --min-interval-hours 就會失效、每次部署都全傳）
//   - 低優先順序（BelowNormal），跑太久（2 小時）就砍掉
// 不管成功失敗都只寫 log，exit code 只給手動執行的人看（deploy.ps1 用 Start-Process 丟到背景，不等它、不看結果）。
//
// 用法：node scripts/failover/publish-bg.mjs --repo <正式站資料夾> -- <publish-azure.mjs 的參數，例 --slot <槽> --min-interval-hours 6>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { redact } from "./azure-blob.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { twIso } = require("../lib/tw-time.js");
const { rotateIfNeeded } = require("../lib/log-rotate.js");

export const LOCK_MAX_AGE_MS = 3 * 3600_000; // 鎖超過 3 小時一定是殘留（程序最多跑 2 小時就會被砍）
export const RUN_TIMEOUT_MS = 2 * 3600_000;

/** publish-azure.mjs 的 exit code → log 上的一句話（對照 publish-azure.mjs 開頭的說明） */
export function describeExit(code, signal) {
  if (signal) return `[FAILED] 被 ${signal} 中止`;
  if (code === 0) return "done（完成，或距離上次發佈不到設定的小時數而略過）";
  if (code === 3) return "skipped：.env.local 沒設 Azure 變數（exit 3）";
  if (code === 4) return "[FAILED] SAS 過期或權限不對（exit 4），見上面訊息與 docs/failover-azure-setup.md 出錯對照";
  if (code === 2) return "[FAILED] 參數錯誤（exit 2）";
  return `[FAILED] exit ${code}`;
}

/**
 * 拿鎖。回傳 null＝拿到了；字串＝拿不到的原因（另一次發佈還在跑）。
 * 鎖檔內容 {pid, at}；pid 已經不在、或超過 maxAgeMs 視為殘留，蓋掉重拿。
 * @param {string} file
 * @param {{ now?: number, isAlive?: (pid: number) => boolean, maxAgeMs?: number, pid?: number }} [o]
 */
export function acquireLock(file, { now = Date.now(), isAlive = pidAlive, maxAgeMs = LOCK_MAX_AGE_MS, pid = process.pid } = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      fs.writeFileSync(file, JSON.stringify({ pid, at: new Date(now).toISOString() }), { flag: "wx" });
      return null;
    } catch (e) {
      if (e?.code !== "EEXIST") throw e;
    }
    let held = null;
    try {
      held = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      // 讀不到／壞掉的鎖：當作殘留
    }
    const age = held ? now - Date.parse(held.at) : Infinity;
    if (held && Number.isInteger(held.pid) && age < maxAgeMs && isAlive(held.pid)) {
      return `上一次發佈還在跑（pid ${held.pid}，${Math.round(age / 60_000)} 分鐘前開始）`;
    }
    fs.rmSync(file, { force: true });
  }
  return "拿不到鎖（同時有另一個發佈剛開始）";
}

export function releaseLock(file, pid = process.pid) {
  try {
    const held = JSON.parse(fs.readFileSync(file, "utf8"));
    if (held.pid === pid) fs.rmSync(file, { force: true });
  } catch {
    // 鎖已經不在：沒事
  }
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === "EPERM"; // 存在但沒權限送訊號＝還活著
  }
}

/** 解析 `--repo <dir> -- <其餘參數>`；沒有 `--` 時 --repo 以外的參數全部轉交 */
export function parseArgs(argv) {
  const sep = argv.indexOf("--");
  const own = sep >= 0 ? argv.slice(0, sep) : argv;
  let rest = sep >= 0 ? argv.slice(sep + 1) : [];
  const i = own.indexOf("--repo");
  const repo = i >= 0 ? own[i + 1] : undefined;
  if (sep < 0) rest = own.filter((_, j) => j !== i && j !== i + 1);
  return { repo, rest };
}

async function main() {
  const { repo, rest } = parseArgs(process.argv.slice(2));
  if (!repo || rest.length === 0) {
    console.error("用法：node scripts/failover/publish-bg.mjs --repo <正式站資料夾> -- --slot <槽> [--min-interval-hours 6]");
    process.exit(2);
  }
  const logDir = path.join(repo, "logs");
  const dataDir = path.join(repo, "data");
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, "failover-publish.log");
  rotateIfNeeded(logFile, 2 * 1024 * 1024, 3);
  const log = (msg) => {
    try {
      fs.appendFileSync(logFile, `[${twIso(Date.now())}] ${redact(msg)}\n`);
    } catch {
      // log 寫不進去也不能讓發佈本身出錯
    }
  };

  const lockFile = path.join(dataDir, "failover-publish.lock");
  const busy = acquireLock(lockFile);
  if (busy) {
    log(`skipped：${busy}`);
    return 0;
  }
  log(`start：publish-azure.mjs ${rest.join(" ")}`);
  try {
    const child = spawn(process.execPath, [path.join(here, "publish-azure.mjs"), ...rest], {
      cwd: repo,
      env: { ...process.env, FAILOVER_STATE: path.join(dataDir, "failover-publish.json") },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    try {
      os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      // 設不了優先順序就照常跑
    }
    const timer = setTimeout(() => {
      log(`[FAILED] 超過 ${RUN_TIMEOUT_MS / 3600_000} 小時，中止`);
      child.kill();
    }, RUN_TIMEOUT_MS);
    for (const stream of [child.stdout, child.stderr]) {
      let buf = "";
      stream.setEncoding("utf8");
      stream.on("data", (d) => {
        buf += d;
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() ?? "";
        for (const l of lines) if (l.trim()) log(`  ${l}`);
      });
      stream.on("end", () => {
        if (buf.trim()) log(`  ${buf}`);
      });
    }
    const { code, signal } = await new Promise((resolve) => {
      child.on("error", (e) => {
        log(`[FAILED] 啟動失敗：${e.message}`);
        resolve({ code: 1, signal: null });
      });
      child.on("close", (c, s) => resolve({ code: c, signal: s }));
    });
    clearTimeout(timer);
    log(describeExit(code, signal));
    return code ?? 1;
  } finally {
    releaseLock(lockFile);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (e) => {
      console.error(redact(String(e?.message ?? e)));
      process.exit(1);
    },
  );
}

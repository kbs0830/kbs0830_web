// @ts-check
// 伺服器 log 的共用寫手（2026-12-13，使用者：「你幫我多做log，記錄伺服器各種問題以方便之後抓封包找問題～」）。CommonJS，不要改成 ESM。
// 前門（server.js）、Next worker（next-worker.js）、Next 裡的模組（shared/server/outbound-log.ts）都用這支寫 logs/<類別>/YYYY-MM-DD.jsonl。
//
// 規則（請求路徑上不能慢、寫壞了不能讓網站壞）：
//   - write() 只把一行推進記憶體佇列；每 flushMs（預設 1 秒）用 fs.promises.appendFile 一次寫一批，計時器 unref
//   - 程序結束（exit 事件）同步補寫剩下的；佇列超過 maxQueue 行就丟棄並計數（磁碟卡住時不吃光記憶體）
//   - 寫失敗（磁碟滿、資料夾被刪、權限）只計數 writeErrors，永遠不丟例外
//   - 台灣日期分檔；單檔超過 maxDayBytes 當天剩下的丟棄並計數；換日（與啟動）時刪掉 keepDays 天前的檔，
//     整個資料夾超過 maxTotalBytes 再從最舊的刪（今天的不刪）
// 多個程序寫同一檔（部署換槽時兩個 worker 並存）：appendFile 是 O_APPEND，一批一次 write，行不會交錯。

const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time");

const FILE_RE = /^(\d{4}-\d{2}-\d{2})(?:\.\d+)?\.jsonl$/;

/**
 * 刪掉超過 keepDays 天的、再刪到總量低於 maxTotalBytes（今天的不刪）。回傳刪掉的檔名。
 * @param {string} dir @param {{ keepDays: number, maxTotalBytes: number, now?: number }} o
 */
function pruneDir(dir, { keepDays, maxTotalBytes, now = Date.now() }) {
  /** @type {string[]} */
  const removed = [];
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => FILE_RE.test(f)).sort();
  } catch {
    return removed;
  }
  const today = twDate(now);
  const cutoff = twDate(now - (keepDays - 1) * 86400_000);
  const rm = (/** @type {string} */ f) => {
    try {
      fs.rmSync(path.join(dir, f), { force: true });
      removed.push(f);
    } catch {}
  };
  /** @type {{ f: string, size: number }[]} */
  const kept = [];
  for (const f of files) {
    const day = /** @type {RegExpExecArray} */ (FILE_RE.exec(f))[1];
    if (day < cutoff) rm(f);
    else {
      let size = 0;
      try {
        size = fs.statSync(path.join(dir, f)).size;
      } catch {}
      kept.push({ f, size });
    }
  }
  let total = kept.reduce((s, k) => s + k.size, 0);
  for (const k of kept) {
    if (total <= maxTotalBytes) break;
    if (k.f.startsWith(today)) continue;
    rm(k.f);
    total -= k.size;
  }
  return removed;
}

/**
 * @param {{
 *   dir: string | (() => string),
 *   keepDays?: number,
 *   maxDayBytes?: number,
 *   maxTotalBytes?: number,
 *   flushMs?: number,
 *   maxQueue?: number,
 *   now?: () => number,
 *   enabled?: () => boolean,
 * }} opts
 */
function createJsonlLog(opts) {
  const keepDays = opts.keepDays ?? 14;
  const maxDayBytes = opts.maxDayBytes ?? 50 * 1024 * 1024;
  const maxTotalBytes = opts.maxTotalBytes ?? 100 * 1024 * 1024;
  const flushMs = opts.flushMs ?? 1000;
  const maxQueue = opts.maxQueue ?? 5000;
  const now = opts.now ?? Date.now;
  // KBS_JSONL_LOG=0：全部的結構化 log 都不寫（出事時的總開關；量效能前後對照也用這個）
  const enabled = opts.enabled ?? (() => process.env.KBS_JSONL_LOG !== "0");
  const dirOf = () => (typeof opts.dir === "function" ? opts.dir() : opts.dir);

  /** @type {{ day: string, line: string }[]} */
  let queue = [];
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  /** @type {Promise<void> | null} */
  let writing = null;
  const stats = { written: 0, dropped: 0, writeErrors: 0, pruned: 0 };
  /** 每個檔目前多大（第一次寫才 stat；沒辦法知道別的程序寫了多少，所以是下限） @type {Map<string, number>} */
  const sizes = new Map();
  let prunedDay = "";
  let exitHooked = false;

  const fileOf = (/** @type {string} */ day) => path.join(dirOf(), `${day}.jsonl`);
  const sizeOf = (/** @type {string} */ file) => {
    let s = sizes.get(file);
    if (s === undefined) {
      try {
        s = fs.statSync(file).size;
      } catch {
        s = 0;
      }
      sizes.set(file, s);
    }
    return s;
  };

  /** @param {string} day */
  function maybePrune(day) {
    if (prunedDay === day) return;
    prunedDay = day;
    sizes.clear();
    try {
      stats.pruned += pruneDir(dirOf(), { keepDays, maxTotalBytes, now: now() }).length;
    } catch {}
  }

  /** 把佇列依檔案分組、套上單檔上限 @returns {Map<string, string>} */
  function takeBatch() {
    const batch = queue;
    queue = [];
    /** @type {Map<string, string>} */
    const out = new Map();
    for (const { day, line } of batch) {
      const file = fileOf(day);
      const size = sizeOf(file);
      const len = Buffer.byteLength(line);
      if (size + len > maxDayBytes) {
        stats.dropped++;
        continue;
      }
      sizes.set(file, size + len);
      out.set(file, (out.get(file) ?? "") + line);
      stats.written++;
    }
    return out;
  }

  async function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (writing) await writing;
    if (queue.length === 0) return;
    maybePrune(twDate(now()));
    const batch = takeBatch();
    writing = (async () => {
      for (const [file, text] of batch) {
        try {
          await fs.promises.mkdir(path.dirname(file), { recursive: true });
          await fs.promises.appendFile(file, text);
        } catch {
          stats.writeErrors++;
        }
      }
    })();
    try {
      await writing;
    } finally {
      writing = null;
    }
  }

  /** 程序結束時：同步把剩下的寫完（exit 事件裡不能 await） */
  function flushSync() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (queue.length === 0) return;
    const batch = takeBatch();
    for (const [file, text] of batch) {
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.appendFileSync(file, text);
      } catch {
        stats.writeErrors++;
      }
    }
  }

  /** @param {Record<string, unknown>} obj 會自動補 t（ISO 時間） */
  function write(obj) {
    try {
      if (!enabled()) return;
      if (queue.length >= maxQueue) {
        stats.dropped++;
        return;
      }
      const t = now();
      const line = JSON.stringify({ t: new Date(t).toISOString(), ...obj }) + "\n";
      queue.push({ day: twDate(t), line });
      if (!exitHooked) {
        exitHooked = true;
        process.once("exit", flushSync);
      }
      if (!timer) {
        timer = setTimeout(() => void flush().catch(() => {}), flushMs);
        timer.unref?.();
      }
    } catch {
      stats.dropped++; // JSON.stringify 遇到循環參照之類：丟掉這行，不影響呼叫端
    }
  }

  return { write, flush, flushSync, stats: () => ({ ...stats, queued: queue.length }), dir: dirOf };
}

module.exports = { createJsonlLog, pruneDir, FILE_RE };

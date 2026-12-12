// @ts-check
// 累計統計檔的「讀 → 改 → 寫」安全讀取（2026-12-13 健檢 §10-2）。
// 以前各處都寫 try { JSON.parse(readFileSync) } catch { 當成沒有 }：檔案「壞掉／讀到一半」跟「不存在」一樣用空統計加 1 再整檔覆寫，累計數字就靜默歸零。
// 規則：只有真的不存在（ENOENT）才從零開始；存在但讀不出來 → 壞檔改名成 <檔名>.corrupt-<時間> 留著、記一行到 logs/errors.log、這一次不寫入。
// 放在 scripts/lib（CommonJS）：server.js 的 raw-traffic／not-found 跟 src 的 data-file.ts 共用同一份（跟 tw-time.js 一樣）。

const fs = require("node:fs");
const path = require("node:path");

/** @typedef {{ state: "missing" } | { state: "ok", value: any } | { state: "corrupt", error: string }} ReadState */

/** 壞檔留下的證據只留這麼多份，免得每次壞都堆一個 */
const KEEP_CORRUPT = 5;

/** @param {string} [logDir] */
function errorsLogPath(logDir) {
  return path.join(logDir || process.env.LOGS_DIR || path.join(process.cwd(), "logs"), "errors.log");
}

/** 跟 src/features/ops/lib/server-errors.ts 同格式（一行一筆 JSON），後台 /admin/ops 看得到 @param {string} file @param {string} message @param {string} [logDir] */
function logCorrupt(file, message, logDir) {
  try {
    const f = errorsLogPath(logDir);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const entry = { t: new Date().toISOString(), path: path.basename(file), method: "-", kind: "data-corrupt", message: message.replace(/\s+/g, " ").slice(0, 300) };
    fs.appendFileSync(f, `${JSON.stringify(entry)}\n`);
  } catch {
    // 記不進去也不能讓請求出錯
  }
}

/** 壞檔改名保留；回新檔名（失敗回 null） @param {string} file */
function quarantine(file) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dest = `${file}.corrupt-${stamp}`;
  try {
    fs.renameSync(file, dest);
  } catch {
    return null;
  }
  try {
    const dir = path.dirname(file);
    const prefix = `${path.basename(file)}.corrupt-`;
    const old = fs.readdirSync(dir).filter((n) => n.startsWith(prefix)).sort();
    for (const n of old.slice(0, Math.max(0, old.length - KEEP_CORRUPT))) fs.rmSync(path.join(dir, n), { force: true });
  } catch {}
  return dest;
}

/**
 * 給「讀 → 改 → 寫」用的讀取。missing＝正常，從零開始；corrupt＝壞檔已改名保留並記 log，呼叫端這次不要寫。
 * 其他讀不了的原因（權限、被鎖）也算 corrupt 但不改名（檔案本身可能沒事），只記 log。
 * @param {string} file @param {{ logDir?: string }} [opts]
 * @returns {ReadState}
 */
function readJsonForUpdate(file, opts = {}) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    const err = /** @type {NodeJS.ErrnoException} */ (e);
    if (err && err.code === "ENOENT") return { state: "missing" };
    const message = `cannot read ${path.basename(file)}: ${err && err.message ? err.message : err}`;
    logCorrupt(file, message, opts.logDir);
    return { state: "corrupt", error: message };
  }
  try {
    const value = JSON.parse(text);
    if (value === null || typeof value !== "object") throw new Error("not an object");
    return { state: "ok", value };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    const dest = quarantine(file);
    const message = `${path.basename(file)} is corrupt (${reason}); ${dest ? `kept as ${path.basename(dest)}` : "rename failed"}, skip this write`;
    logCorrupt(file, message, opts.logDir);
    return { state: "corrupt", error: message };
  }
}

/** 原子寫入：先寫 .tmp 再改名（暫存檔名帶 pid，兩個 server 同時寫不會搶同一個）。失敗回 false @param {string} file @param {unknown} value */
function writeJsonAtomic(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
    return true;
  } catch {
    return false;
  }
}

module.exports = { readJsonForUpdate, writeJsonAtomic, errorsLogPath };

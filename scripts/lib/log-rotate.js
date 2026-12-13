// server.log 的輪替與 data/ 殘留暫存檔清理（2026-12-13 健康檢查 §6.7、§10-5）。
// - 以前：超過 5 MB 先刪 .1 再改名，只留一份舊的；中間任何一步丟例外（防毒、另一個 process 開著檔）log() 就整個丟出去，
//   前門的請求處理跟著出錯。而且「先刪再改名」改名失敗時舊的 .1 已經沒了
// - 現在：.4→.5、.3→.4…、本檔→.1 依序改名（Windows 的 rename 會直接蓋過目標，不用先刪），每一步各自 try；
//   最舊那份（.KEEP）被 .KEEP-1 蓋掉就是丟棄。輪替失敗照樣往原檔寫，下次再試
// - cleanStaleTmp：原子寫入（shared/server/data-file.ts、radar-live.js）的暫存檔叫 `<檔名>.<pid>.tmp`，寫到一半被砍就會留下來。
//   只清超過 maxAgeMs（預設 10 分鐘）的，正在寫的不會被刪
// CommonJS（scripts/**/*.js 一律 CommonJS）；單元測試 log-rotate.test.ts
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_KEEP = 5;

/**
 * 檔案超過 maxBytes 就輪替成 .1～.keep。回傳有沒有輪替（不丟例外）
 * @param {string} file
 * @param {number} maxBytes
 * @param {number} [keep]
 */
function rotateIfNeeded(file, maxBytes, keep = DEFAULT_KEEP) {
  let size;
  try {
    size = fs.statSync(file).size;
  } catch {
    return false; // 檔案還不存在
  }
  if (size <= maxBytes) return false;
  for (let i = keep - 1; i >= 1; i--) {
    try {
      fs.renameSync(`${file}.${i}`, `${file}.${i + 1}`);
    } catch {
      // 這一份不存在（剛開始輪替）或被鎖：跳過，不影響其他份
    }
  }
  try {
    fs.renameSync(file, `${file}.1`);
    return true;
  } catch {
    return false; // 被別的 process 開著：照樣往原檔寫，下次再試
  }
}

const TMP_RE = /\.\d+\.tmp$/;

/**
 * 清 dir（不往下層找）裡超過 maxAgeMs 的 `*.<pid>.tmp`。回傳刪掉的檔名（不丟例外）
 * @param {string} dir
 * @param {{ maxAgeMs?: number, now?: number }} [opts]
 */
function cleanStaleTmp(dir, opts = {}) {
  const { maxAgeMs = 10 * 60_000, now = Date.now() } = opts;
  const removed = [];
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return removed;
  }
  for (const name of names) {
    if (!TMP_RE.test(name)) continue;
    const f = path.join(dir, name);
    try {
      const st = fs.statSync(f);
      if (!st.isFile() || now - st.mtimeMs < maxAgeMs) continue;
      fs.rmSync(f, { force: true });
      removed.push(name);
    } catch {
      // 剛好被改名走、被鎖：跳過
    }
  }
  return removed;
}

module.exports = { rotateIfNeeded, cleanStaleTmp, DEFAULT_KEEP };

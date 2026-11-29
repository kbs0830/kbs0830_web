// @ts-check
// .env.local 的讀寫（2026-11-30 整理：server.js、search-console、youtube、youtube-auth、spotify-get-refresh-token 原本各寫一份解析）。
// 讀用 Node 內建的 util.parseEnv（引號、註解、export 前綴都照 dotenv 規則），不用自己寫 regex。
// 預設是這個 repo 根目錄的 .env.local（在 worktree 裡跑就是 worktree 那份，跟原本各支腳本的行為一樣）。CommonJS，不要改成 ESM。

"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { parseEnv } = require("node:util");

const ENV_FILE = path.resolve(__dirname, "..", "..", ".env.local");

/** 讀 .env.local 成物件；沒有檔案回 {} @param {string} [file] @returns {Record<string, string>} */
function readEnvFile(file = ENV_FILE) {
  try {
    return /** @type {Record<string, string>} */ (parseEnv(fs.readFileSync(file, "utf8")));
  } catch {
    return {};
  }
}

/**
 * 改（或新增）一個變數，其他行原樣保留。值不印出來——金鑰、token 只寫進檔案
 * @param {string} key @param {string} value @param {string} [file]
 */
function writeEnvVar(key, value, file = ENV_FILE) {
  const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/) : [];
  while (lines.at(-1) === "") lines.pop();
  const i = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (i >= 0) lines[i] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
  fs.writeFileSync(file, `${lines.join("\n")}\n`);
}

module.exports = { ENV_FILE, readEnvFile, writeEnvVar };

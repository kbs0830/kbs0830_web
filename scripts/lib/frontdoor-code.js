// 前門自己跑的是哪一版程式（2026-12-01，零停機部署的漏洞）。
//
// 前門（scripts/server.js）是排程工作 kbs0830_NextJS 起的長駐行程，部署只換底下的 Next 槽，前門自己的程式碼（server.js 跟它
// require 進來的 scripts/lib/*）改了不會重新載入。12-01 22:11 推上去的安全修正（front-door.js 不再照 Connection 標頭刪
// cf-connecting-ip）因此在正式站沒有生效，一直到 22:44 手動重啟排程才載入。
//
// 做法：不手寫「前門用到哪些檔」的清單（一定會漏），前門開好之後直接看 require.cache——Node 真的載入過的檔案就是前門的程式。
// 把每個檔的雜湊寫進 data/frontdoor-code.json；部署時（scripts/frontdoor-ctl.js code）重新算磁碟上同一批檔案的雜湊，
// 不一樣＝重啟前門才會載入新程式。比雜湊、不比 commit：commit 天天在變，前門的程式很少變，比 commit 的話每次部署都要重啟。
//
// 雜湊前把 CRLF 換成 LF：這台 core.autocrlf=true，工作目錄是 CRLF、git 裡是 LF，這樣磁碟上的檔案跟 `git show <commit>:<檔>` 才比得起來。
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

/** 換行統一成 LF 再算雜湊（只差換行的不算改了程式） */
function hashContent(buf) {
  return sha(Buffer.from(buf.toString("utf8").replace(/\r\n/g, "\n"), "utf8"));
}

function hashFile(abs) {
  try {
    return hashContent(fs.readFileSync(abs));
  } catch {
    return null;
  }
}

/** 整組程式的指紋：檔名＋雜湊排好串起來再算一次（log、後台顯示用，前 12 碼） */
function codeHash(files) {
  const lines = Object.keys(files)
    .toSorted()
    .map((rel) => `${rel}:${files[rel]}`)
    .join("\n");
  return sha(lines).slice(0, 12);
}

/**
 * require.cache 裡屬於 root 這份程式的檔案（相對路徑、斜線統一成 /）。
 * 排除 node_modules（套件更新會先停站重裝，前門本來就會重啟）跟點開頭的資料夾（.live、.claude/worktrees、.next-*）
 * @param {string} root
 * @param {Record<string, unknown>} [cache]  預設 require.cache（測試傳假的）
 * @returns {string[]}
 */
function loadedFiles(root, cache = require.cache) {
  const base = path.resolve(root) + path.sep;
  const out = [];
  for (const abs of Object.keys(cache)) {
    if (!abs.startsWith(base)) continue;
    const rel = abs.slice(base.length).split(path.sep).join("/");
    const parts = rel.split("/");
    if (parts.includes("node_modules") || parts.some((p) => p.startsWith("."))) continue;
    out.push(rel);
  }
  return out.toSorted();
}

function git(root, args, opts = {}) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", timeout: 10_000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"], ...opts });
}

function gitHead(root) {
  try {
    return git(root, ["rev-parse", "HEAD"]).trim() || null;
  } catch {
    return null;
  }
}

/** 某個 commit 裡這個檔的雜湊；commit 裡沒有這個檔回 null（git 叫不動就丟例外，呼叫端當成「不知道」） */
function hashAtCommit(root, commit, rel) {
  try {
    return hashContent(execFileSync("git", ["-C", root, "show", `${commit}:${rel}`], { timeout: 10_000, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 << 20 }));
  } catch (e) {
    const msg = String((e && e.stderr) || "");
    if (/does not exist|exists on disk, but not in/i.test(msg)) return null;
    throw e;
  }
}

/**
 * 前門開好之後呼叫：把載入的檔案跟雜湊寫進 file。之後再呼叫（定期）只補「後來才 require 的檔」，已經記過的不重算
 * ——已經載入記憶體的程式不會因為磁碟上的檔變了就跟著變，重算的話就看不出落後了。
 * @typedef {{ pid: number, port: number, mode: string, root: string, commit: string|null, startedAt: string, recordedAt: string, codeHash: string, files: Record<string, string> }} CodeManifest
 * @param {{ root: string, file: string, pid?: number, mode?: string, port?: number, cache?: Record<string, unknown>, previous?: CodeManifest|null }} o
 * @returns {{ commit: string|null, codeHash: string, count: number, added: string[], manifest: CodeManifest }}
 */
function recordCode({ root, file, pid = process.pid, mode = "", port = 0, cache = require.cache, previous = null }) {
  const files = previous && previous.pid === pid ? { ...previous.files } : {};
  const added = [];
  for (const rel of loadedFiles(root, cache)) {
    if (rel in files) continue;
    const h = hashFile(path.join(root, rel));
    if (h) {
      files[rel] = h;
      added.push(rel);
    }
  }
  const manifest = {
    pid,
    port,
    mode,
    root: path.resolve(root),
    commit: previous && previous.pid === pid ? previous.commit : gitHead(root),
    startedAt: previous && previous.pid === pid ? previous.startedAt : new Date(Date.now() - process.uptime() * 1000).toISOString(),
    recordedAt: new Date().toISOString(),
    codeHash: codeHash(files),
    files,
  };
  if (added.length > 0 || !previous) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
  }
  return { commit: manifest.commit, codeHash: manifest.codeHash, count: Object.keys(files).length, added, manifest };
}

/** 磁碟上（root）同一批檔案跟前門載入時比：changed＝內容不同，missing＝檔案不見了 */
function compareWithDisk(manifest, root = manifest.root) {
  const changed = [];
  const missing = [];
  for (const [rel, h] of Object.entries(manifest.files || {})) {
    const now = hashFile(path.join(root, rel));
    if (now === null) missing.push(rel);
    else if (now !== h) changed.push(rel);
  }
  return { changed, missing };
}

/** 某個 commit（例如上線中那一槽 build 的 commit）裡同一批檔案跟前門載入時比 */
function compareWithCommit(manifest, commit, root = manifest.root) {
  const changed = [];
  const missing = [];
  for (const [rel, h] of Object.entries(manifest.files || {})) {
    const then = hashAtCommit(root, commit, rel);
    if (then === null) missing.push(rel);
    else if (then !== h) changed.push(rel);
  }
  return { changed, missing };
}

module.exports = { hashContent, hashFile, codeHash, loadedFiles, gitHead, recordCode, compareWithDisk, compareWithCommit, SLOT_COMMIT_FILE: "kbs-commit.txt" };

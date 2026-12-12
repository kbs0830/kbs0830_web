// @ts-check
// test-server.js 的登記資料夾（<tmp>/kbs0830-test/<port>/：state.json、data、logs、queue）怎麼安全地收、怎麼找孤兒（2026-12-07）。
//
// 起因：A 在 stop 3200（殺掉 server → port 空出來 → 等一下 → 刪 <port> 資料夾），B 在這中間 start 挑到同一個 3200、
// 先把資料夾清掉重建、開始 build，接著 A 的「刪資料夾」把 B 的 data／logs／build.log 一起刪了（B 的 tsc.log ENOENT、build 失敗）。
// 所以：
//   1. stop 在殺 server「之前」先在資料夾放 stopping.json（誰在停、何時）；start 挑 port 時跳過「有人正在停」的 port
//      （放標記的行程還活著、而且不到 2 分鐘——停的人被硬砍、標記留下來也不會永遠佔著那個 port）
//   2. start 一挑到 port、建好資料夾就寫 reserve.json（start 行程的 pid），server 開好寫 state.json 後拿掉；
//      stop 刪資料夾前再讀一次：state.json（或 reserve.json）的 pid 還是要停的那一台才刪，換人了、讀不到都不刪
// 為什麼不改成每次 start 用唯一的資料夾（3200-<pid>）：<tmp>/kbs0830-test/<port> 這個位置有別的地方在用——
// e2e/admin-workers.spec.ts 從 baseURL 的 port 找測試站的 data／queue、host-health.js 數活著的測試站、
// 維修旗標的說明（kbs-ops parts/08）都寫死 <port>；改名要跟著動一串，而上面兩條已經把競態關掉
"use strict";

const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const STOPPING = "stopping.json";
const STOPPING_MAX_MS = 2 * 60_000;

/** @param {number} pid */
function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return /** @type {NodeJS.ErrnoException} */ (e).code === "EPERM";
  }
}

/** @param {string} file */
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

const RESERVE = "reserve.json";

/**
 * 這個資料夾現在是誰的：state.json 的 server pid；還沒開 server（start 正在排隊／build）就是 reserve.json 的 start 行程 pid；都讀不到 null
 * @param {string} base */
function ownerPid(base) {
  for (const f of ["state.json", RESERVE]) {
    const s = readJson(path.join(base, f));
    if (s && Number.isInteger(s.pid)) return s.pid;
  }
  return null;
}

/** start 挑到 port、建好資料夾就寫：這個資料夾是我的（server 開起來、寫 state.json 後拿掉）。list 也靠它認出「佔位中」的 port 不是孤兒
 * @param {string} base */
function markReserved(base, pid = process.pid, now = Date.now()) {
  fs.writeFileSync(path.join(base, RESERVE), JSON.stringify({ pid, at: now }));
}

/**
 * 正在 build（佔著 port、還沒開 server）的：<registry>/<port>/reserve.json 的行程還活著
 * @param {string} registry
 * @returns {{ port: number, pid: number, at: number }[]}
 */
function readReservations(registry, isAlive = pidAlive) {
  if (!fs.existsSync(registry)) return [];
  return fs
    .readdirSync(registry)
    .filter((d) => /^\d+$/.test(d))
    .flatMap((d) => {
      const r = readJson(path.join(registry, d, RESERVE));
      return r && Number.isInteger(r.pid) && isAlive(r.pid) ? [{ port: Number(d), pid: r.pid, at: r.at }] : [];
    });
}

/** stop 殺 server 之前：放「正在停」的標記。資料夾不在就不建（不要替別人把資料夾建回來）
 * @param {string} base */
function markStopping(base, pid = process.pid, now = Date.now()) {
  if (!fs.existsSync(base)) return false;
  try {
    fs.writeFileSync(path.join(base, STOPPING), JSON.stringify({ pid, at: now }));
    return true;
  } catch {
    return false;
  }
}

/** 拿掉自己放的標記（別人的不動）
 * @param {string} base */
function clearStopping(base, pid = process.pid) {
  const m = readJson(path.join(base, STOPPING));
  if (m && m.pid === pid) fs.rmSync(path.join(base, STOPPING), { force: true });
}

/**
 * 這個 port 的資料夾是不是有人正在停：標記在、放標記的行程還活著、不到 2 分鐘
 * @param {string} base
 * @param {{ isAlive?: (pid: number) => boolean, now?: number, maxAgeMs?: number }} [o]
 */
function beingStopped(base, { isAlive = pidAlive, now = Date.now(), maxAgeMs = STOPPING_MAX_MS } = {}) {
  const m = readJson(path.join(base, STOPPING));
  if (!m || !Number.isInteger(m.pid) || typeof m.at !== "number") return false;
  return now - m.at < maxAgeMs && isAlive(m.pid);
}

/**
 * 佔住 port 的空 listener（start 在 build 的一兩分鐘內佔著，build 完才放掉開 server）。
 * 2026-12-12：外面有人連上這個 port（例如別的程式掃 port、list 的探測、瀏覽器分頁）時——
 *   · 連線一直不斷 → close() 的 callback 永遠不來，start 卡在「放掉 listener」那一步、build 完不開 server；
 *   · 連線被對方 reset → socket 沒有 error handler，Unhandled 'error' 讓 start 整個行程崩掉，也不開 server。
 * 所以每條連進來的 socket 都吃掉錯誤、馬上關掉，放掉時也把還沒關的全部 destroy。
 * @param {number} port
 * @param {string} [host]
 * @returns {Promise<net.Server | null>} 佔不到（已有人用）回 null
 */
function reservePort(port, host = "::") {
  return new Promise((resolve) => {
    const s = net.createServer((sock) => {
      sock.on("error", () => {});
      sock.destroy();
    });
    s.on("error", () => {}); // listening 之後的錯誤（例如 EMFILE）不要讓行程崩掉
    s.once("error", () => resolve(null)); // 佔不到
    s.once("listening", () => resolve(s));
    s.listen(port, host); // 預設 "::"：dual-stack，IPv4、IPv6 有人佔都算佔用
  });
}

/**
 * 放掉 reservePort 佔的 listener。close() 一呼叫就不再接新連線、port 立刻空出來；
 * callback 要等所有連線結束才來，所以最多等 timeoutMs 就往下走，不讓 start 卡在這裡。
 * @param {net.Server} server
 * @param {number} [timeoutMs]
 */
function releasePort(server, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    timer.unref();
    server.close(() => {
      clearTimeout(timer);
      resolve(undefined);
    });
  });
}

/**
 * 從 PORT_MIN 往上挑第一個能用的 port：有人正在停的跳過，其餘用 reserve 實際佔看看（佔得到就是空的）
 * @template T
 * @param {{ min: number, max: number, registry: string, reserve: (port: number) => Promise<T | null>, isStopping?: (base: string) => boolean }} o
 * @returns {Promise<{ port: number, holder: T, skipped: number[] } | null>}
 */
async function firstFreePort({ min, max, registry, reserve, isStopping = (b) => beingStopped(b) }) {
  /** @type {number[]} */
  const skipped = [];
  for (let p = min; p <= max; p++) {
    if (isStopping(path.join(registry, String(p)))) {
      skipped.push(p);
      continue;
    }
    const holder = await reserve(p);
    if (holder) return { port: p, holder, skipped };
  }
  return null;
}

/**
 * stop 收尾：資料夾還是要停的那一台（state.json 的 pid 一樣）才刪；回傳刪了沒有、不刪的話現在是誰的
 * @param {string} base
 * @param {number} pid  要停的那一台 server 的 pid
 * @returns {{ removed: boolean, owner: number | null }}
 */
function removeIfOwned(base, pid) {
  const owner = ownerPid(base);
  if (owner !== pid) {
    clearStopping(base);
    return { removed: false, owner };
  }
  fs.rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  return { removed: true, owner };
}

/**
 * netstat -ano -p TCP 的輸出 → 在 min～max 之間 LISTENING 的 port → pid（IPv4／IPv6 同一個 port 只算一次）
 * @param {string} text
 * @param {number} min
 * @param {number} max
 */
function parseListeners(text, min, max) {
  /** @type {Map<number, number>} */
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    const f = line.trim().split(/\s+/); // Proto  Local  Foreign  State  PID
    if (f.length < 5 || f[3] !== "LISTENING") continue;
    const port = Number(f[1].slice(f[1].lastIndexOf(":") + 1));
    if (port >= min && port <= max && !out.has(port)) out.set(port, Number(f[4]));
  }
  return out;
}

/**
 * 孤兒：在聽 3200～3299、但沒有登記的（沒有 state.json，或登記的 pid 不是正在聽的那個）。只列出來，不砍
 * registered 要含所有「這個 port 是我的」的來源：state.json（server）、reserve.json（start 佔位中）、排隊號碼牌（舊版 test-server 沒有 reserve.json，build 時靠牌子上的 port＋pid 認）
 * @param {Map<number, number>} listeners  port → pid
 * @param {{ port: number, pid: number }[]} registered
 */
function findOrphans(listeners, registered) {
  const ok = new Set(registered.map((r) => `${r.port}:${r.pid}`));
  /** @type {Map<number, number>} */
  const byPort = new Map();
  for (const r of registered) if (!byPort.has(r.port)) byPort.set(r.port, r.pid);
  return [...listeners]
    .filter(([port, pid]) => !ok.has(`${port}:${pid}`))
    .map(([port, pid]) => ({ port, pid, registeredPid: byPort.get(port) ?? null }))
    .toSorted((a, b) => a.port - b.port);
}

module.exports = { reservePort, releasePort, STOPPING, RESERVE, ownerPid, markReserved, readReservations, markStopping, clearStopping, beingStopped, firstFreePort, removeIfOwned, parseListeners, findOrphans, pidAlive };

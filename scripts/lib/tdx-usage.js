// @ts-check
// TDX 用量紀錄（2026-12-13，待辦「TDX 點數用量達基礎方案 80%」）：每次真的送出請求（含重試、含 token 換發）記一筆，
// 依「台灣日期＋來源＋API 路徑」累加次數、回應位元組、HTTP 狀態分布，寫到 logs/tdx-usage.json。CommonJS：網站（src/shared/tdx/client.ts）
// 跟腳本（scripts/lib/tdx.mjs）共用同一份。
//
// 絕不記金鑰、token、Authorization 標頭、查詢字串：只收「路徑」。
// 寫檔批次：記憶體先累加，網站每 FLUSH_MS 寫一次（timer unref，不卡程序結束），程序結束（exit）同步再寫一次；不在每次請求寫檔。
// 寫入是「讀檔 → 加上本程序的增量 → 原子寫回」，網站跟腳本同時寫只有毫秒級的窗口（少記幾筆可接受）。
//
// 格式：{ "YYYY-MM-DD": { "<來源> <路徑>": { source, path, calls, bytes, status: { "200": n, "429": n, "err": n } } } }，保留 62 天。
const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time");

const KEEP_DAYS = 62;
const FLUSH_MS = 5 * 60_000;
const TOKEN_PATH = "/auth/token";

/** 只留路徑：去掉協定網域、查詢字串、錨點 @param {string} p */
function normalizePath(p) {
  let s = String(p);
  s = s.replace(/^https?:\/\/[^/]+/i, "");
  s = s.split(/[?#]/)[0];
  s = s.replace(/^\/api\/basic(?=\/)/, "");
  return s.startsWith("/") ? s : `/${s}`;
}

/** 回應位元組：有讀到 body 就用 body 長度，沒有就用 content-length，都沒有 0 @param {number|null|undefined} bodyBytes @param {Headers|null|undefined} headers */
function bytesOf(bodyBytes, headers) {
  if (typeof bodyBytes === "number" && bodyBytes >= 0) return bodyBytes;
  const cl = Number(headers?.get("content-length"));
  return Number.isFinite(cl) && cl > 0 ? cl : 0;
}

/** @typedef {{ source: string, path: string, calls: number, bytes: number, status: Record<string, number> }} Entry */

/** 把 add（一天的增量）加進 into @param {Record<string, Entry>} into @param {Record<string, Entry>} add */
function mergeDay(into, add) {
  for (const [k, e] of Object.entries(add)) {
    const t = (into[k] ??= { source: e.source, path: e.path, calls: 0, bytes: 0, status: {} });
    t.calls += e.calls;
    t.bytes += e.bytes;
    for (const [s, n] of Object.entries(e.status)) t.status[s] = (t.status[s] ?? 0) + n;
  }
}

/** 只留最近 KEEP_DAYS 天 @param {Record<string, unknown>} all */
function prune(all) {
  const days = Object.keys(all).sort();
  for (const d of days.slice(0, Math.max(0, days.length - KEEP_DAYS))) delete all[d];
}

/**
 * @param {{ source: string, file: string | (() => string), flushMs?: number, now?: () => number }} opts
 */
function createRecorder({ source, file, flushMs = 0, now = Date.now }) {
  /** @type {Record<string, Record<string, Entry>>} */
  let pending = {};
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  let hooked = false;

  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (Object.keys(pending).length === 0) return true;
    const mine = pending;
    pending = {};
    try {
      const f = typeof file === "function" ? file() : file;
      /** @type {Record<string, Record<string, Entry>>} */
      let all = {};
      try {
        all = JSON.parse(fs.readFileSync(f, "utf8")) || {};
      } catch {}
      for (const [day, es] of Object.entries(mine)) mergeDay((all[day] ??= {}), es);
      prune(all);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const tmp = `${f}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(all));
      fs.renameSync(tmp, f);
      return true;
    } catch {
      // 寫失敗：放回去下次再試，不影響請求
      for (const [day, es] of Object.entries(mine)) mergeDay((pending[day] ??= {}), es);
      return false;
    }
  }

  /** 記一次真的送出的請求。status：HTTP 狀態碼，連線失敗給 0 @param {{ path: string, status: number, bytes?: number | null, headers?: Headers | null }} r */
  function record({ path: p, status, bytes, headers }) {
    const day = twDate(now());
    const pth = normalizePath(p);
    const e = ((pending[day] ??= {})[`${source} ${pth}`] ??= { source, path: pth, calls: 0, bytes: 0, status: {} });
    e.calls++;
    e.bytes += bytesOf(bytes, headers);
    const key = status ? String(status) : "err";
    e.status[key] = (e.status[key] ?? 0) + 1;
    if (!hooked) {
      hooked = true;
      process.once("exit", flush);
    }
    if (flushMs > 0 && !timer) {
      timer = setTimeout(flush, flushMs);
      timer.unref?.();
    }
  }

  return { record, flush, pendingCount: () => Object.values(pending).reduce((n, d) => n + Object.values(d).reduce((m, e) => m + e.calls, 0), 0) };
}

/** 舊 PTX 計點的估算：動態 1 點／千次、靜態 2 點／千次，傳輸 2 點／GB。靜態動態分不出來，兩個都給（下限、上限）。以 TDX 會員中心為準 @param {number} calls @param {number} bytes */
function estimatePoints(calls, bytes) {
  const transfer = (bytes / 1024 ** 3) * 2;
  return { low: calls / 1000 + transfer, high: (calls / 1000) * 2 + transfer };
}

/** 腳本端的 logs 資料夾：LOGS_DIR，沒有就從腳本位置往上找有 .env.local 的資料夾（worktree 也寫到正式站那份），再退回 repo/logs */
function defaultLogFile() {
  if (process.env.LOGS_DIR) return path.join(process.env.LOGS_DIR, "tdx-usage.json");
  const root = path.join(__dirname, "..", "..");
  for (let dir = root, i = 0; i < 6; i++, dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, ".env.local"))) return path.join(dir, "logs", "tdx-usage.json");
  }
  return path.join(root, "logs", "tdx-usage.json");
}

module.exports = { createRecorder, normalizePath, bytesOf, mergeDay, prune, estimatePoints, defaultLogFile, TOKEN_PATH, KEEP_DAYS, FLUSH_MS };

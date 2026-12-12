// @ts-check
// scripts/logs.js 的計算部分（2026-12-13；讀 logs/outbound、health、requests 與 errors.log）。CommonJS，純函式好測。
const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time");
const { FILE_RE } = require("./jsonl-log");

/** "24h"、"30m"、"7d"、"90s" → 毫秒；看不懂回 def @param {string | undefined} s @param {number} def */
function parseDuration(s, def) {
  const m = /^(\d+(?:\.\d+)?)\s*([smhd])$/i.exec(String(s ?? "").trim());
  if (!m) return def;
  return Number(m[1]) * { s: 1e3, m: 6e4, h: 3.6e6, d: 8.64e7 }[/** @type {"s"|"m"|"h"|"d"} */ (m[2].toLowerCase())];
}

/** 讀一個資料夾裡 since 之後的行（壞行略過） @param {string} dir @param {number} since @returns {Record<string, any>[]} */
function readJsonlDir(dir, since) {
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => FILE_RE.test(f)).sort();
  } catch {
    return [];
  }
  const firstDay = twDate(since - 86400_000); // 檔名是台灣日期、t 是 UTC：多讀前一天再用 t 過濾
  const out = [];
  for (const f of files) {
    if (/** @type {RegExpExecArray} */ (FILE_RE.exec(f))[1] < firstDay) continue;
    let text = "";
    try {
      text = fs.readFileSync(path.join(dir, f), "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      if (!line) continue;
      try {
        const o = JSON.parse(line);
        if (Date.parse(o.t) >= since) out.push(o);
      } catch {}
    }
  }
  return out.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
}

/** errors.log（Next onRequestError，JSONL 單檔） @param {string} file @param {number} since */
function readErrorsLog(file, since) {
  try {
    return fs
      .readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter((o) => o && Date.parse(o.t) >= since);
  } catch {
    return [];
  }
}

/** @param {number[]} xs @param {number} p */
function percentile(xs, p) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(s.length * p) - 1))];
}

const isOutboundFail = (/** @type {any} */ o) => !o.ev && Boolean(o.err);

/** 每個主機：次數、失敗數／率、p50／p95 耗時、收到的 bytes、錯誤類型、狀態碼 @param {Record<string, any>[]} lines */
function hostStats(lines) {
  /** @type {Map<string, { host: string, n: number, fails: number, ms: number[], bytes: number, errs: Record<string, number>, st: Record<string, number> }>} */
  const by = new Map();
  for (const o of lines) {
    if (o.ev) continue;
    let h = by.get(o.host);
    if (!h) by.set(o.host, (h = { host: o.host, n: 0, fails: 0, ms: [], bytes: 0, errs: {}, st: {} }));
    h.n++;
    if (o.err) {
      h.fails++;
      h.errs[o.err] = (h.errs[o.err] ?? 0) + 1;
    }
    h.ms.push(o.ms ?? 0);
    h.bytes += o.bytes ?? 0;
    h.st[o.st] = (h.st[o.st] ?? 0) + 1;
  }
  return [...by.values()]
    .map((h) => ({ host: h.host, n: h.n, fails: h.fails, failRate: h.fails / h.n, p50: percentile(h.ms, 0.5), p95: percentile(h.ms, 0.95), max: Math.max(...h.ms), bytes: h.bytes, errs: h.errs, st: h.st }))
    .sort((a, b) => b.n - a.n);
}

/** 某主機（片段比對）各路徑的統計＋最近的失敗 @param {Record<string, any>[]} lines @param {string} host @param {number} [recent] */
function hostDetail(lines, host, recent = 10) {
  const mine = lines.filter((o) => !o.ev && String(o.host).includes(host));
  /** @type {Map<string, Record<string, any>[]>} */
  const byPath = new Map();
  for (const o of mine) {
    const list = byPath.get(o.path) ?? [];
    list.push(o);
    byPath.set(o.path, list);
  }
  const paths = [...byPath.entries()]
    .map(([p, l]) => ({ path: p, n: l.length, fails: l.filter((o) => o.err).length, p50: percentile(l.map((o) => o.ms), 0.5), p95: percentile(l.map((o) => o.ms), 0.95), bytes: l.reduce((s, o) => s + (o.bytes ?? 0), 0) }))
    .sort((a, b) => b.n - a.n);
  return { hosts: [...new Set(mine.map((o) => o.host))], paths, failures: mine.filter((o) => o.err).slice(-recent) };
}

/**
 * 最近的錯誤（新的在後）：對外失敗、快取退回、5xx、慢請求不算、例外、不正常的結束與啟動、errors.log
 * @param {{ outbound: Record<string, any>[], requests: Record<string, any>[], health: Record<string, any>[], errors: Record<string, any>[] }} src @param {number} n
 */
function recentErrors(src, n) {
  /** @type {{ t: string, src: string, text: string }[]} */
  const out = [];
  for (const o of src.outbound) {
    if (isOutboundFail(o)) out.push({ t: o.t, src: "outbound", text: `${o.m} ${o.host}${o.path} → ${o.st || "-"} ${o.err}${o.code ? `(${o.code})` : ""} ${o.ms}ms${o.try ? ` try${o.try}` : ""}${o.key ? ` [${o.key}]` : ""}${o.msg ? ` ${o.msg}` : ""}` });
    else if (o.ev === "fallback") out.push({ t: o.t, src: "cache", text: `${o.key} 抓不到 → ${o.stale ? "給舊資料" : "沒資料（那塊不顯示）"}：${o.msg ?? ""}` });
  }
  for (const o of src.requests) if (o.ev === "req" && o.st >= 500) out.push({ t: o.t, src: "request", text: `${o.m} ${o.route} → ${o.st} ${o.ms}ms${o.bot ? " bot" : ""} vid=${o.vid}` });
  for (const o of src.health) {
    const who = `${o.role}${o.slot ? ` ${o.slot}` : ""} pid ${o.pid}`;
    if (o.ev === "uncaught" || o.ev === "rejection") out.push({ t: o.t, src: "health", text: `${who} ${o.ev}: ${String(o.err).split("\n").slice(0, 3).join(" | ")}` });
    else if (o.ev === "exit" && o.code !== 0) out.push({ t: o.t, src: "health", text: `${who} exit code ${o.code}（${o.reason}）` });
    else if (o.ev === "start" && o.prev && !o.prev.clean) out.push({ t: o.t, src: "health", text: `${who} 啟動；上一個 pid ${o.prev.pid} 沒有正常結束，最後活著 ${o.prev.lastSeen}` });
    else if (o.ev === "worker-exit" && o.as === "active") out.push({ t: o.t, src: "health", text: `上線中的 worker ${o.slot} pid ${o.wpid} 自己結束（${o.code}）` });
  }
  for (const o of src.errors) out.push({ t: o.t, src: "errors.log", text: `${o.method} ${o.path} ${o.kind}: ${o.message}` });
  return out.sort((a, b) => Date.parse(a.t) - Date.parse(b.t)).slice(-n);
}

/** 健康曲線摘要：每個角色（＋槽）每 bucketMs 一格的最大值，與事件 @param {Record<string, any>[]} lines @param {number} bucketMs */
function healthSummary(lines, bucketMs) {
  /** @type {Map<string, Map<number, { n: number, rss: number, heap: number, p99: number, max: number, util: number, handles: number, inflight: number }>>} */
  const series = new Map();
  const events = [];
  for (const o of lines) {
    if (o.ev !== "min") {
      events.push(o);
      continue;
    }
    const who = o.role === "next" ? `next ${o.slot ?? ""}`.trim() : o.role;
    const b = Math.floor(Date.parse(o.t) / bucketMs) * bucketMs;
    let s = series.get(who);
    if (!s) series.set(who, (s = new Map()));
    const c = s.get(b) ?? { n: 0, rss: 0, heap: 0, p99: 0, max: 0, util: 0, handles: 0, inflight: 0 };
    c.n++;
    c.rss = Math.max(c.rss, o.rss ?? 0);
    c.heap = Math.max(c.heap, o.heap ?? 0);
    c.p99 = Math.max(c.p99, o.elu?.p99 ?? 0);
    c.max = Math.max(c.max, o.elu?.max ?? 0);
    c.util = Math.max(c.util, o.util ?? 0);
    c.handles = Math.max(c.handles, o.handles ?? 0);
    c.inflight = Math.max(c.inflight, o.inflight ?? 0);
    s.set(b, c);
  }
  return {
    series: [...series.entries()].map(([who, m]) => ({ who, buckets: [...m.entries()].sort((a, b) => a[0] - b[0]).map(([t, c]) => ({ t, ...c })) })),
    events,
  };
}

/** 請求彙總：每分鐘彙總加總、5xx 與慢請求清單 @param {Record<string, any>[]} lines @param {number} [top] */
function requestSummary(lines, top = 10) {
  const tot = { n: 0, s2: 0, s3: 0, s4: 0, s5: 0, slow: 0, bot: 0, p95max: 0, max: 0 };
  for (const o of lines) {
    if (o.ev !== "min") continue;
    for (const k of /** @type {const} */ (["n", "s2", "s3", "s4", "s5", "slow", "bot"])) tot[k] += o[k] ?? 0;
    tot.p95max = Math.max(tot.p95max, o.p95 ?? 0);
    tot.max = Math.max(tot.max, o.max ?? 0);
  }
  const reqs = lines.filter((o) => o.ev === "req");
  /** @type {Map<string, number>} */
  const byRoute = new Map();
  for (const o of reqs) if (o.st >= 500) byRoute.set(o.route, (byRoute.get(o.route) ?? 0) + 1);
  return {
    total: tot,
    errorRoutes: [...byRoute.entries()].sort((a, b) => b[1] - a[1]).slice(0, top),
    slowest: reqs.filter((o) => o.slow).sort((a, b) => b.ms - a.ms).slice(0, top),
    recent5xx: reqs.filter((o) => o.st >= 500).slice(-top),
  };
}

module.exports = { parseDuration, readJsonlDir, readErrorsLog, percentile, hostStats, hostDetail, recentErrors, healthSummary, requestSummary };

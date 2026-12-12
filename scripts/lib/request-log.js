// @ts-check
// 請求 log（2026-12-13）：前門（server.js 的 withAccessLog）每個請求結束時叫 record()，寫 logs/requests/YYYY-MM-DD.jsonl。CommonJS。
// server.log 每個請求都有一行文字，但一天就輪替掉、不能統計；這份只留「出事的」，留 14 天：
//   - ev:"req"：5xx 全記、超過 slowMs（2 秒）的慢請求全記。欄位 m、route、st、ms、bytes、bot、vid、cf（有沒有經過 Cloudflare）
//   - ev:"min"：其餘只計數，每分鐘一行彙總 n、s2／s3／s4／s5、slow、bot、p50／p95／max（ms）
// 隱私：不記 IP 原文、Cookie、Authorization、查詢字串、表單內容、Referer。route＝路徑去查詢字串，數字／長雜湊段換成 :id。
// vid＝sha256(每日隨機鹽＋IP＋UA) 前 10 碼：同一天同一個來源的 5xx 串得起來，鹽只在記憶體、每天（與重啟）換，事後反推不回 IP。

const crypto = require("node:crypto");
const path = require("node:path");
const { createJsonlLog } = require("./jsonl-log");
const { isBrowserUA } = require("./bot-patterns");
const { redactPath } = require("./log-redact");
const { twDate } = require("./tw-time");

/** 路徑 → 路由樣子：去查詢字串、遮金鑰段、純數字／uuid／長 hex 段換 :id、/_next/static 收成一個 @param {unknown} url */
function routeOf(url) {
  const p = redactPath(url);
  if (p.startsWith("/_next/static/")) return "/_next/static/*";
  if (p.startsWith("/_next/image")) return "/_next/image";
  return p
    .split("/")
    .map((seg) => (/^\d+$/.test(seg) || /^[0-9a-f]{12,}$/i.test(seg) || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(seg) ? ":id" : seg))
    .join("/")
    .slice(0, 120);
}

/** 排序後的百分位數 @param {number[]} sorted @param {number} p */
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)] : 0);

/**
 * @param {{ logsDir: string, slowMs?: number, logger?: ReturnType<typeof createJsonlLog>, now?: () => number, intervalMs?: number }} o
 */
function createRequestLog(o) {
  const logger =
    o.logger ?? createJsonlLog({ dir: path.join(o.logsDir, "requests"), keepDays: 14, maxDayBytes: 20 * 1024 * 1024, maxTotalBytes: 70 * 1024 * 1024 });
  const slowMs = o.slowMs ?? 2000;
  const now = o.now ?? Date.now;
  let salt = { day: "", value: Buffer.alloc(0) };
  const emptyMinute = () => ({ n: 0, s2: 0, s3: 0, s4: 0, s5: 0, slow: 0, bot: 0, times: /** @type {number[]} */ ([]) });
  let minute = emptyMinute();

  /** @param {string} ip @param {string} ua */
  function vidOf(ip, ua) {
    const day = twDate(now());
    if (salt.day !== day) salt = { day, value: crypto.randomBytes(16) };
    return crypto.createHash("sha256").update(salt.value).update(ip).update("\0").update(ua).digest("hex").slice(0, 10);
  }

  /**
   * @param {{ method?: string, url?: string, headers: Record<string, string | string[] | undefined>, socket?: { remoteAddress?: string } }} req
   * @param {{ statusCode: number, getHeader?: (n: string) => unknown }} res
   * @param {number} ms
   */
  function record(req, res, ms) {
    try {
      const st = res.statusCode;
      const ua = String(req.headers["user-agent"] || "");
      const bot = !isBrowserUA(ua);
      minute.n++;
      if (st >= 500) minute.s5++;
      else if (st >= 400) minute.s4++;
      else if (st >= 300) minute.s3++;
      else minute.s2++;
      if (ms > slowMs) minute.slow++;
      if (bot) minute.bot++;
      if (minute.times.length < 20_000) minute.times.push(ms);
      if (st < 500 && ms <= slowMs) return;
      const ip = String(req.headers["cf-connecting-ip"] || req.socket?.remoteAddress || "");
      const len = Number(res.getHeader?.("content-length"));
      logger.write({
        ev: "req",
        m: req.method,
        route: routeOf(req.url),
        st,
        ms,
        ...(Number.isFinite(len) ? { bytes: len } : {}),
        bot,
        cf: Boolean(req.headers["cf-connecting-ip"]),
        vid: vidOf(ip, ua),
        ...(ms > slowMs ? { slow: true } : {}),
      });
    } catch {}
  }

  /** 把這一分鐘的彙總寫出去（沒有請求就不寫） */
  function flushMinute() {
    const m = minute;
    minute = emptyMinute();
    if (m.n === 0) return;
    const sorted = m.times.sort((a, b) => a - b);
    logger.write({ ev: "min", n: m.n, s2: m.s2, s3: m.s3, s4: m.s4, s5: m.s5, slow: m.slow, bot: m.bot, p50: pct(sorted, 0.5), p95: pct(sorted, 0.95), max: sorted.at(-1) ?? 0 });
  }
  const timer = setInterval(flushMinute, o.intervalMs ?? 60_000);
  timer.unref();
  process.once("exit", () => {
    flushMinute();
    logger.flushSync();
  });

  return { record, flushMinute, logger, stop: () => clearInterval(timer) };
}

module.exports = { createRequestLog, routeOf };

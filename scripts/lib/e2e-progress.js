// E2E 進度（2026-12-07，使用者在手機看工人看板：「E2E 同時 1 台・平常約 21 秒——這東西有進度條可以看嗎？」）
//
// test-server.js 的 runWatched 本來就逐段讀 Playwright line reporter 的輸出（卡住偵測用）。line reporter 每開始一個測試印一行
//   \x1b[1A\x1b[2K[130/604] [chromium] › e2e/foo.spec.ts:12:3 › 標題
// （1.65.1 的 LineReporter._updateLine：n＝已經開始的測試數，重試也會 +1，所以可能超過 N，這裡夾在 N 以內）。
// 這支只負責「從輸出解析 [n/N]、節流後回報」，寫進號碼牌由 test-server.js 做；排隊、卡住偵測完全不經過這裡。
"use strict";

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
const PROGRESS = /^\s*\[(\d+)\/(\d+)\]/;

/** 一行輸出 → { done, total }；不是進度行回 null */
function parseProgressLine(line) {
  const m = PROGRESS.exec(String(line).replace(ANSI, ""));
  if (!m) return null;
  const total = Number(m[2]);
  const done = Number(m[1]);
  if (!(total > 0) || !(done >= 0)) return null;
  return { done: Math.min(done, total), total };
}

/**
 * 吃一段段的輸出（可能切在行中間），解析最新的 [n/N]，數字有變才回報、最多每 throttleMs 一次；
 * 節流期間的最後一筆用計時器補送（長測試中間不印新行，也會送到最新的數字）。
 * @param {object} o
 * @param {(p: { done: number, total: number, at: number }) => void} o.onUpdate
 * @param {number} [o.throttleMs]  預設 5 秒
 * @param {() => number} [o.now]
 */
function createProgressTracker({ onUpdate, throttleMs = 5000, now = Date.now }) {
  let buf = "";
  /** @type {{ done: number, total: number, at: number } | null} */
  let latest = null;
  /** @type {{ done: number, total: number } | null} */
  let sent = null;
  let sentAt = -Infinity;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  const changed = () => !!latest && (!sent || sent.done !== latest.done || sent.total !== latest.total);
  const send = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!changed() || !latest) return;
    sent = { done: latest.done, total: latest.total };
    sentAt = now();
    onUpdate({ ...latest });
  };
  const maybeSend = () => {
    if (!changed()) return;
    const wait = sentAt + throttleMs - now();
    if (wait <= 0) send();
    else if (!timer) {
      timer = setTimeout(send, wait);
      timer.unref?.();
    }
  };

  return {
    /** 餵一段輸出（Buffer 或字串） */
    feed(chunk) {
      buf += String(chunk);
      const lines = buf.split(/\r\n|\r|\n/);
      buf = lines.pop() ?? "";
      if (buf.length > 4096) buf = buf.slice(-4096); // 很長又沒換行的輸出不要一直累積
      for (const line of lines) {
        const p = parseProgressLine(line);
        if (p) latest = { ...p, at: now() };
      }
      maybeSend();
    },
    /** 結束時：把還沒送的最新一筆送出去、停掉計時器 */
    flush() {
      const p = parseProgressLine(buf);
      if (p) latest = { ...p, at: now() };
      buf = "";
      send();
    },
    /** 目前解析到的最新進度（沒有 null） */
    latest: () => (latest ? { ...latest } : null),
  };
}

/**
 * 剩下多久（毫秒）。有進度時用「這一輪每項平均 × 剩下項數」；才剛開始（done < minDone）時改用歷史每項時間，都沒有回 null。
 * @param {{ done: number, total: number, at: number } | null | undefined} p
 * @param {number} startedAt  拿到名額的時間
 * @param {number} now
 * @param {{ perItemMs?: number | null, minDone?: number }} [o]
 */
function remainingMs(p, startedAt, now, { perItemMs = null, minDone = 3 } = {}) {
  if (!p || !(p.total > 0)) return null;
  const left = Math.max(0, p.total - p.done);
  let rate = null;
  if (p.done >= minDone && p.at > startedAt) rate = (p.at - startedAt) / p.done;
  else if (perItemMs && perItemMs > 0) rate = perItemMs;
  if (rate === null) return null;
  // 「做到第 n 項」是 p.at 那一刻的狀態；之後又過了多久要扣掉（至少留 0）
  return Math.max(0, Math.round(rate * left - Math.max(0, now - p.at)));
}

module.exports = { parseProgressLine, createProgressTracker, remainingMs };

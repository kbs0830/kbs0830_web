// @ts-check
// 現在機器忙不忙（2026-12-02）：test-server 的 E2E 用來決定 Playwright worker 數。
// 取樣一小段時間的 CPU 使用率（os.cpus() 兩次差值），不依賴 PowerShell／計數器。
"use strict";

const os = require("node:os");
const { setTimeout: sleep } = require("node:timers/promises");

/** @returns {{ idle: number, total: number }} */
function snapshot() {
  let idle = 0;
  let total = 0;
  for (const { times } of os.cpus()) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}

/** 取樣 ms 毫秒的整機 CPU 使用率（0～100） */
async function sampleCpuPct(ms = 3000) {
  const a = snapshot();
  await sleep(ms);
  const b = snapshot();
  const total = b.total - a.total;
  return total > 0 ? Math.round((1 - (b.idle - a.idle) / total) * 100) : 0;
}

/**
 * 依 CPU 使用率決定 worker 數：超過 busyPct 降到 2、超過 veryBusyPct 降到 1，不忙就維持 base。
 * 只會降、不會升（base 本來就小於門檻對應的數字就不動）。
 * @param {number} cpuPct
 * @param {number} base
 * @param {{ busyPct?: number, veryBusyPct?: number }} [opts]
 */
function pickWorkers(cpuPct, base, { busyPct = 70, veryBusyPct = 85 } = {}) {
  if (cpuPct > veryBusyPct) return Math.min(base, 1);
  if (cpuPct > busyPct) return Math.min(base, 2);
  return base;
}

const GB = 1024 ** 3;
const round1 = (/** @type {number} */ x) => Math.round(x * 10) / 10;

/**
 * E2E 同時幾台（2026-12-07，使用者：「一次只能跑一台 E2E 改成照 CPU 性能」）：floor(執行緒 / 6)，夾在 2～4（12/08 下限 1→2）。桌機 i7-12700 20 執行緒＝3 台。
 * 一台 E2E（Playwright 5 worker＋各自的 Chrome＋測試 server）實測大約吃 5～6 條執行緒，所以每 6 條給一台。
 * TEST_E2E_SLOTS 有設＝硬上限，直接用它（調低、或要比 CPU 算的多都可以）。build 不走這裡（固定 1 台：next build 一台就吃滿 CPU）
 * @param {number} threads  os.availableParallelism()
 * @param {number | string} [envSlots]  TEST_E2E_SLOTS（環境變數字串）
 * @returns {{ slots: number, basis: string }}
 */
function e2eSlotsFor(threads, envSlots) {
  if (Number(envSlots) > 0) return { slots: Math.floor(Number(envSlots)), basis: `TEST_E2E_SLOTS=${Math.floor(Number(envSlots))}` };
  // 下限 2（2026-12-08，使用者：「Build跟e2e下限兩台，避免一台卡住整個進度」）：6 條執行緒以下的機器也給 2 台，CPU 忙時 worker 會自動降
  const n = Math.min(4, Math.max(2, Math.floor(threads / 6)));
  return { slots: n, basis: `依 CPU：${threads} 執行緒` };
}

/**
 * 不阻塞的 CPU 量法：每次呼叫回「距離上一次呼叫」這段時間的整機使用率（第一次是建立以來）。
 * 排隊訊息每 30 秒印一次、看板每 15 秒問一次，各自的區間平均剛好合用
 * @param {() => { idle: number, total: number }} [snap]
 */
function createCpuMeter(snap = snapshot, minSpanMs = 500 * os.availableParallelism()) {
  let last = snap();
  return {
    /** @returns {number | null}  區間太短（每條執行緒不到約 0.5 秒）量不準，回 null、也不重設起點 */
    pct() {
      const cur = snap();
      const total = cur.total - last.total;
      if (total < minSpanMs) return null;
      const idle = cur.idle - last.idle;
      last = cur;
      return Math.round((1 - idle / total) * 100);
    },
  };
}

/**
 * 輪到時的負載檢查（E2E）：取樣 sampleMs 的 CPU 使用率低於 cpuMax、可用記憶體高於 memMinGb，兩個都過才開始。
 * 量法用注入的函式（測試換成假的）。沒過的 reason 寫「CPU 82%，等降到 70% 以下」這種一句話。回 { check, cpuMax, memMinGb }
 * @param {object} [o]
 * @param {(ms: number) => Promise<number>} [o.sampleCpu]
 * @param {() => number} [o.freeMem]  位元組
 * @param {number} [o.cpuMax]   預設 TEST_E2E_CPU_MAX 或 70
 * @param {number} [o.memMinGb] 預設 TEST_E2E_MEM_MIN_GB 或 4
 * @param {number} [o.sampleMs]
 */
function createLoadGate({ sampleCpu = sampleCpuPct, freeMem = os.freemem, cpuMax, memMinGb, sampleMs = 3000 } = {}) {
  const maxPct = cpuMax ?? (Number(process.env.TEST_E2E_CPU_MAX) > 0 ? Number(process.env.TEST_E2E_CPU_MAX) : 70);
  const minGb = memMinGb ?? (Number(process.env.TEST_E2E_MEM_MIN_GB) >= 0 && process.env.TEST_E2E_MEM_MIN_GB ? Number(process.env.TEST_E2E_MEM_MIN_GB) : 4);
  /** @returns {Promise<{ ok: boolean, cpuPct: number, freeGb: number, reason?: string }>} */
  const check = async () => {
    const cpuPct = await sampleCpu(sampleMs);
    const freeGb = round1(freeMem() / GB);
    if (cpuPct >= maxPct) return { ok: false, cpuPct, freeGb, reason: `CPU ${cpuPct}%，等降到 ${maxPct}% 以下` };
    if (freeGb <= minGb) return { ok: false, cpuPct, freeGb, reason: `可用記憶體 ${freeGb} GB，等到 ${minGb} GB 以上` };
    return { ok: true, cpuPct, freeGb };
  };
  return { check, cpuMax: maxPct, memMinGb: minGb };
}

/** 現在的可用記憶體（GB，一位小數） */
const freeGbNow = (freeMem = os.freemem) => round1(freeMem() / GB);

module.exports = { sampleCpuPct, pickWorkers, e2eSlotsFor, createCpuMeter, createLoadGate, freeGbNow };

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

module.exports = { sampleCpuPct, pickWorkers };

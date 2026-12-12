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

/**
 * 開跑前決定 Playwright worker 數（2026-12-08）：不要被「暫時的 CPU 尖峰」拖低整輪（worker 數開跑後不能改）。
 * 實例：12/08 16:20 總機合併 E2E 開跑那一刻，旁邊另一個 worktree 的 build 剛好在跑，CPU 73% → 8 降成 2，之後 CPU 掉到 5% 也維持 2，
 * 708 項跑了 40 分鐘以上（10 worker 時 10.8 分）。
 * 做法：
 * 1. 量 sampleMs 的 CPU；沒過門檻直接用 base
 * 2. 偏忙：看是誰（build 中的 port、其他在跑的 E2E）。其他 E2E 在跑 ≥ othersE2eCut（預設 2）台＝真的忙，立刻降（不等）
 * 3. 其他情況先等最多 waitMs（預設 60 秒）、每 sampleMs 重量，掉下去就用 base
 * 4. 等完還忙：只有 build 在跑（沒有其他 E2E 或只有 1 台）＝CPU 是 build 造成的，門檻放寬到 busy 85／veryBusy 95（build 是 BelowNormal，
 *    不該因此砍 worker）；沒有 build 也沒有別的 E2E＝是 test-server 以外的東西在吃，照原本門檻降
 * @param {object} o
 * @param {number} o.base
 * @param {() => { builds: string[], e2es: string[] }} o.others  別人在跑的 build／E2E（port 或 pid 的標籤）
 * @param {(ms: number) => Promise<number>} [o.sample]
 * @param {(ms: number) => Promise<unknown>} [o.wait]  兩次取樣中間的間隔（測試換成假的）
 * @param {number} [o.sampleMs]
 * @param {number} [o.waitMs]
 * @param {number} [o.othersE2eCut]
 * @param {(msg: string) => void} [o.log]
 * @returns {Promise<{ workers: number, cpuPct: number, waitedMs: number, reason: string | null }>}
 */
async function settleWorkers({ base, others, sample = sampleCpuPct, wait = sleep, sampleMs = 3000, waitMs = 60_000, othersE2eCut = 2, log = () => {} }) {
  let waited = 0;
  let pct = await sample(sampleMs);
  const tag = (/** @type {{ builds: string[], e2es: string[] }} */ o) =>
    `build 中 ${o.builds.length ? o.builds.join("、") : "無"}、其他 E2E ${o.e2es.length ? o.e2es.join("、") : "無"}`;
  for (;;) {
    if (pickWorkers(pct, base) === base) return { workers: base, cpuPct: pct, waitedMs: waited, reason: null };
    const o = others();
    if (o.e2es.length >= othersE2eCut) {
      const w = pickWorkers(pct, base);
      return { workers: w, cpuPct: pct, waitedMs: waited, reason: `CPU ${pct}%，已有 ${o.e2es.length} 台其他 E2E 在跑（${tag(o)}）` };
    }
    if (waited >= waitMs) {
      if (o.builds.length > 0) {
        const w = pickWorkers(pct, base, { busyPct: 85, veryBusyPct: 95 });
        return {
          workers: w,
          cpuPct: pct,
          waitedMs: waited,
          reason: w === base ? `CPU ${pct}% 是旁邊 build 造成的（${tag(o)}），不降 worker` : `CPU ${pct}%，等了 ${Math.round(waited / 1000)} 秒仍偏忙（${tag(o)}）`,
        };
      }
      return { workers: pickWorkers(pct, base), cpuPct: pct, waitedMs: waited, reason: `CPU ${pct}%，等了 ${Math.round(waited / 1000)} 秒仍偏忙，不是 test-server 的（${tag(o)}）` };
    }
    log(`CPU ${pct}% 偏忙（${tag(o)}），再量一次看會不會降（已等 ${Math.round(waited / 1000)} 秒，最多等 ${Math.round(waitMs / 1000)} 秒）`);
    await wait(sampleMs);
    pct = await sample(sampleMs); // 取樣本身也是 sampleMs 的時間
    waited += sampleMs * 2;
  }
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

// Windows 的「可認可記憶體」（commit）剩多少 GB：12/08 實測可用 RAM 還有 9.7 GB、commit 只剩 6.2 GB 時，
// Next build 的 static worker 一樣 OOM（FATAL ERROR: AlignedAlloc … out of memory）；閒置的 Claude session 與 MCP 的 node 吃掉大部分 commit。
// 讀不到（非 Windows、PowerShell 逾時）回 null，呼叫端當成「不擋」。
function freeCommitGb() {
  if (process.platform !== "win32") return null;
  try {
    const out = require("node:child_process").execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", "(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory"],
      { encoding: "utf8", timeout: 8000, windowsHide: true },
    );
    const kb = Number(out.trim());
    return Number.isFinite(kb) && kb > 0 ? round1(kb / 1024 / 1024) : null;
  } catch {
    return null;
  }
}

/**
 * commit 使用率（%）：(Total−Free)/Total，純函式。兩個數字單位相同即可（KB）；不合理的值回 null
 * @param {number} totalKb
 * @param {number} freeKb
 */
function commitPctOf(totalKb, freeKb) {
  if (!(totalKb > 0) || !(freeKb >= 0) || freeKb > totalKb) return null;
  return Math.round(((totalKb - freeKb) / totalKb) * 1000) / 10;
}

/**
 * Windows commit 使用率（2026-12-13 健檢 §7.4）：Win32_OperatingSystem 的 TotalVirtualMemorySize 與 FreeVirtualMemory。
 * 12/10 可用 RAM 還有、commit 滿了，整批 E2E 吃 ERR_INSUFFICIENT_RESOURCES。讀不到回 null（呼叫端不擋）
 * @returns {{ usedPct: number, freeGb: number, totalGb: number } | null}
 */
function commitUsage() {
  if (process.platform !== "win32") return null;
  try {
    const out = require("node:child_process").execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", "$o = Get-CimInstance Win32_OperatingSystem; \"$($o.TotalVirtualMemorySize) $($o.FreeVirtualMemory)\""],
      { encoding: "utf8", timeout: 8000, windowsHide: true },
    );
    const [total, free] = out.trim().split(/\s+/).map(Number);
    const usedPct = commitPctOf(total, free);
    if (usedPct === null) return null;
    return { usedPct, freeGb: round1(free / 1024 / 1024), totalGb: round1(total / 1024 / 1024) };
  } catch {
    return null;
  }
}

module.exports = { commitPctOf, commitUsage, sampleCpuPct, pickWorkers, settleWorkers, e2eSlotsFor, createCpuMeter, createLoadGate, freeGbNow, freeCommitGb };

// 桌機（正式站主機）的硬體紀錄（2026-12-02，使用者：「我的主機有問題嗎？…能不能做一個 log 追蹤，包含 ram、gpu、硬碟等等」）。
//
// 那天 01:00 量到的狀況就是要被追蹤的那種：CPU 連續 100%、RAM 26.9／31.7 GB、認可（commit）61／73 GB、138 個 node 行程、
// 7 台 test-server 同時開著、GPU VRAM 6.7／8 GB（Ollama 的 llama-server）、C: 剩 93 GB。
//
// scripts/server.js（只有正式站 port 3000）啟動時開：每 60 秒取樣一次
//   - Node 自己量（不用開行程）：CPU 總使用率（os.cpus() 兩次相減＝這一分鐘的平均）、RAM、各磁碟剩餘空間（fs.statfsSync）
//   - 常駐的 PowerShell 取樣器（host-sampler.ps1，開一次、之後 stdin 送一行取樣一次）：認可記憶體、磁碟忙碌程度、
//     全部行程的名稱＋CPU 時間＋記憶體（NtQuerySystemInformation 一次讀完，不讀命令列）、每 6 小時讀一次磁碟健康狀態
//   - nvidia-smi 一次查完 GPU 使用率／VRAM／溫度／功耗／風扇（一次約 50 ms CPU）
// 寫：logs/host/YYYY-MM-DD.jsonl（台灣日期，一分鐘一行，留 90 天）、data/host-health.json（最新一筆＋24 小時歷史＋最大值＋告警）。
// 告警：problems() 算好每一種問題現在成不成立，watchdog.ps1 每 5 分鐘照 active 寄信／寄恢復信（跟 radar-health 同一套）。
// 讀不到（一般權限）：CPU 溫度（ACPI thermal zone 只回固定的 301 K＝27.9°C，不是 CPU 溫度）、SMART 細項（溫度、壽命、錯誤數要管理員）。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, execFile } = require("node:child_process");
const { twDate } = require("./tw-time.js");

const POLL_MS = 60_000;
const KEEP_MS = 24 * 3600_000; // host-health.json 裡的歷史（畫折線、算持續多久）
const KEEP_DAYS = 90; // logs/host/*.jsonl
const DISK_HEALTH_EVERY_MS = 6 * 3600_000; // Get-PhysicalDisk 第一次要 2～3 秒 CPU，健康狀態也不會常變
const SAMPLER_TIMEOUT_MS = 20_000;
const GB = 1024 ** 3;
const MB = 1024 ** 2;

// ── 告警門檻（只寫在這裡；/admin/ops 的顏色、watchdog 的信都從這裡來）────────────────────────────────
// 理由寫在每一行；改門檻要一起改 host-health.test.ts
const LIMITS = {
  // RAM：32 GB 裡用到 92%（剩不到 2.5 GB）Windows 就開始大量換頁、前門回應變慢。持續 10 分鐘才算（build 會瞬間衝高）。降到 88% 以下才恢復
  ramPct: 92, ramRecoverPct: 88, ramMinutes: 10,
  // 認可記憶體（commit）：到上限就會有程式配置失敗直接當掉（不是變慢）。12/02 量到 84%，90% 持續 10 分鐘就寄
  commitPct: 90, commitRecoverPct: 85, commitMinutes: 10,
  // C: 剩不到 30 GB：每次部署的 build 槽、npm／pnpm 快取、Windows 更新都在 C:，30 GB 大約是兩三次大更新的量。回到 35 GB 才恢復
  cFreeGB: 30, cFreeRecoverGB: 35,
  // GPU 83°C：RTX 3070 預設的溫度目標就是 83°C，超過開始降頻；持續 5 分鐘（打遊戲瞬間衝高不寄）。降到 78°C 以下才恢復
  gpuTempC: 83, gpuRecoverC: 78, gpuMinutes: 5,
  // CPU 滿載＋部署：CPU ≥ 95% 持續 30 分鐘、而且現在正在部署（data/deploying.lock）。11/29 部署 build 被搶 CPU 逾時、連續失敗 9 次就是這樣
  cpuPct: 95, cpuMinutes: 30,
};
// 後台顏色用的「偏高」：比告警門檻低一點，先變黃
const WARN = { cpuPct: 90, ramPct: 85, commitPct: 85, gpuTempC: 78, vramPct: 90, cFreeGB: 50, diskBusyPct: 90 };

const num = (v) => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const round1 = (v) => (v === null ? null : Math.round(v * 10) / 10);

// ── 解析 ──────────────────────────────────────────────────────────────────────

/** host-sampler.ps1 一次的輸出（到 E 之前）→ 物件 */
function parseSampler(text) {
  const out = { mem: null, disks: {}, procs: [], diskHealth: null, selfCpuMs: null };
  for (const line of String(text).split(/\r?\n/)) {
    const f = line.split("\t");
    if (f[0] === "M" && f.length >= 5) {
      out.mem = { commitTotal: num(f[1]), commitLimit: num(f[2]), physTotal: num(f[3]), physAvail: num(f[4]) };
    } else if (f[0] === "D" && f.length >= 3 && /^[A-Z]:$/.test(f[1])) {
      out.disks[f[1]] = { busy: num(f[2]), num: num(f[3]) };
    } else if (f[0] === "P" && f.length >= 5) {
      const pid = num(f[1]);
      if (pid !== null) out.procs.push({ pid, name: f[2], cpu: num(f[3]) ?? 0, mem: num(f[4]) ?? 0 });
    } else if (f[0] === "H" && f.length >= 4) {
      (out.diskHealth ??= []).push({ model: f[1], media: f[2], status: f[3], num: num(f[4]) });
    } else if (f[0] === "S") {
      out.selfCpuMs = num(f[1]);
    }
  }
  return out;
}

/** nvidia-smi --query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,fan.speed,name --format=csv,noheader,nounits */
function parseNvidiaSmi(text) {
  const line = String(text).split(/\r?\n/).find((l) => l.trim());
  if (!line) return null;
  const f = line.split(",").map((s) => s.trim());
  if (f.length < 6) return null;
  const n = (v) => (/^\[?N\/A\]?$/i.test(v) ? null : num(v));
  return { util: n(f[0]), vramUsedMB: n(f[1]), vramTotalMB: n(f[2]), tempC: n(f[3]), powerW: round1(n(f[4])), fanPct: n(f[5]), name: f[6] || null };
}

/** os.cpus() → 全部核心加總的 idle／total（ms） */
function cpuTimes(cpus) {
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    const t = c.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  return { idle, total };
}

/** 兩次 cpuTimes 之間的使用率（%） */
function cpuPct(prev, cur) {
  if (!prev || !cur) return null;
  const dt = cur.total - prev.total;
  if (dt <= 0) return null;
  return Math.max(0, Math.min(100, Math.round(((dt - (cur.idle - prev.idle)) / dt) * 1000) / 10));
}

// 不列進「吃資源的前 5 名」：Idle 是閒置時間、不是程式
const NOT_A_PROGRAM = new Set(["Idle"]);

/**
 * 每個程式（同名合併，例：117 個 node.exe 算一列）這一分鐘用了多少 CPU、現在佔多少記憶體。
 * prevCpu：上一次的 Map<"pid:名稱", 累計 CPU（100ns）>；沒有（第一次）就不算 CPU。
 * CPU% 是「整台電腦的百分比」（跟工作管理員一樣）：用掉的 CPU 時間 ÷（經過時間 × 邏輯核心數）
 */
function rankPrograms(procs, prevCpu, elapsedMs, cores, n = 5) {
  const by = new Map();
  for (const p of procs) {
    if (NOT_A_PROGRAM.has(p.name)) continue;
    const g = by.get(p.name) ?? { name: p.name, count: 0, cpu100ns: 0, mem: 0 };
    g.count++;
    g.mem += p.mem;
    if (prevCpu) {
      const before = prevCpu.get(`${p.pid}:${p.name}`);
      // 上一次沒有＝這一分鐘內才開的，累計的全部都是這段時間用的
      const d = before === undefined ? p.cpu : p.cpu - before;
      if (d > 0) g.cpu100ns += d;
    }
    by.set(p.name, g);
  }
  const rows = [...by.values()].map((g) => ({
    name: g.name,
    count: g.count,
    cpuPct: prevCpu && elapsedMs > 0 ? round1((g.cpu100ns / 1e4 / (elapsedMs * cores)) * 100) : null,
    memMB: Math.round(g.mem / MB),
  }));
  return {
    cpu: prevCpu ? rows.filter((r) => r.cpuPct > 0).toSorted((a, b) => b.cpuPct - a.cpuPct).slice(0, n) : [],
    mem: rows.toSorted((a, b) => b.memMB - a.memMB).slice(0, n),
  };
}

const cpuMap = (procs) => new Map(procs.map((p) => [`${p.pid}:${p.name}`, p.cpu]));

const countByName = (procs, name) => procs.filter((p) => p.name.toLowerCase() === name).length;

/** test-server.js 的登記資料夾（<tmp>/kbs0830-test/<port>/state.json）裡，pid 還活著的有幾台 */
function countTestServers(dirs, alivePids) {
  const seen = new Set();
  for (const dir of dirs) {
    let names = [];
    try {
      names = fs.readdirSync(dir).filter((d) => /^\d+$/.test(d));
    } catch {
      continue;
    }
    for (const d of names) {
      try {
        const s = JSON.parse(fs.readFileSync(path.join(dir, d, "state.json"), "utf8"));
        if (Number.isFinite(s.pid) && alivePids.has(s.pid)) seen.add(s.port ?? d);
      } catch {
        // 寫到一半、已經刪掉：略過
      }
    }
  }
  return seen.size;
}

/** 各磁碟的大小／剩餘（fs.statfsSync，不用開行程） */
function diskSpace(letters) {
  const out = {};
  for (const l of letters) {
    try {
      const s = fs.statfsSync(`${l}\\`);
      out[l] = { sizeGB: round1((s.blocks * s.bsize) / GB), freeGB: round1((s.bavail * s.bsize) / GB) };
    } catch {
      // 光碟機、拔掉的隨身碟
    }
  }
  return out;
}

/**
 * 把各來源的數字組成一筆紀錄（jsonl 的一行，也是 host-health.json 的 current）。
 * 數字讀不到的一律 null，不猜。cpuTempC 一般權限讀不到，固定 null（見檔案開頭）
 */
function buildSample({ t, cpu, totalMem, freeMem, sampler, gpu, space, testServers, top }) {
  const m = sampler && sampler.mem;
  const ramUsed = totalMem - freeMem;
  const disks = {};
  for (const [l, s] of Object.entries(space || {})) disks[l] = { ...s, busy: sampler?.disks?.[l]?.busy ?? null };
  return {
    t,
    cpu,
    cpuTempC: null,
    ram: { usedGB: round1(ramUsed / GB), totalGB: round1(totalMem / GB), pct: round1((ramUsed / totalMem) * 100) },
    commit: m && m.commitLimit ? { usedGB: round1(m.commitTotal / GB), limitGB: round1(m.commitLimit / GB), pct: round1((m.commitTotal / m.commitLimit) * 100) } : null,
    gpu: gpu || null,
    disks,
    procs: sampler && sampler.procs.length ? { total: sampler.procs.length, node: countByName(sampler.procs, "node.exe"), chrome: countByName(sampler.procs, "chrome.exe") } : null,
    testServers: testServers ?? null,
    top: top || { cpu: [], mem: [] },
  };
}

// ── 狀態檔與告警 ────────────────────────────────────────────────────────────────

/** 歷史裡只留畫圖、判斷持續時間要用的幾個數字（一分鐘一點、24 小時約 1440 點） */
const slim = (s) => ({
  t: s.t,
  cpu: s.cpu,
  ram: s.ram ? s.ram.pct : null,
  com: s.commit ? s.commit.pct : null,
  gpu: s.gpu ? s.gpu.util : null,
  gt: s.gpu ? s.gpu.tempC : null,
  vram: s.gpu && s.gpu.vramTotalMB ? round1((s.gpu.vramUsedMB / s.gpu.vramTotalMB) * 100) : null,
  c: s.disks && s.disks["C:"] ? s.disks["C:"].freeGB : null,
});

/**
 * 最近 minutes 分鐘「每一筆」都 test 成立，而且資料真的涵蓋了那麼久（少於 minutes 分鐘的資料不算持續）。
 * 取樣中間斷超過 3 分鐘（前門重啟、取樣器掛掉）也不算持續
 */
function sustained(history, now, minutes, test) {
  const from = now - minutes * 60_000;
  const recent = history.filter((p) => p.t >= from - 30_000);
  if (recent.length === 0 || recent[0].t > from + 90_000) return false;
  for (let i = 1; i < recent.length; i++) if (recent[i].t - recent[i - 1].t > 3 * 60_000) return false;
  return recent.every(test);
}

const max = (list, k) => {
  const v = list.map((p) => p[k]).filter((x) => x !== null && x !== undefined);
  return v.length ? Math.max(...v) : null;
};
const min = (list, k) => {
  const v = list.map((p) => p[k]).filter((x) => x !== null && x !== undefined);
  return v.length ? Math.min(...v) : null;
};

/**
 * 每一種問題現在成不成立。prevActive：上一輪的結果（遲滯：寄過「太高」之後要降到恢復門檻以下才算好了）。
 * ctx.deploying：data/deploying.lock 在不在。數字讀不到（null）就維持上一輪的判斷，不能當成「恢復」
 * （radar-health 踩過：讀不到算成 false，寄出「✅ 溫度恢復（null°C）」）
 */
function problems(state, prevActive, ctx = {}) {
  const now = state.checkedAt;
  const h = state.history;
  const cur = state.current;
  const out = [];
  const add = (key, active, known, cooldown, subject, body, recover) =>
    out.push({ key, active: known ? Boolean(active) : Boolean(prevActive[key]), cooldown, subject, body, recover });
  const top = (list, unit) => (list && list.length ? list.map((r) => `  ${r.name}${r.count > 1 ? ` ×${r.count}` : ""}：${r[unit === "%" ? "cpuPct" : "memMB"]}${unit === "%" ? "%" : " MB"}`).join("\n") : "  （沒有資料）");
  const tops = cur ? `吃 CPU 的前 5 名：\n${top(cur.top.cpu, "%")}\n吃記憶體的前 5 名：\n${top(cur.top.mem, "MB")}` : "";
  const extra = cur ? `node 行程 ${cur.procs ? cur.procs.node : "?"} 個、測試站 ${cur.testServers ?? "?"} 台。` : "";

  const ram = cur && cur.ram ? cur.ram.pct : null;
  const ramHigh = prevActive["host-ram"]
    ? ram !== null && ram >= LIMITS.ramRecoverPct
    : sustained(h, now, LIMITS.ramMinutes, (p) => p.ram !== null && p.ram >= LIMITS.ramPct);
  add("host-ram", ramHigh, ram !== null, 360, `🧠 主機記憶體快用完（${ram}%）`,
    `RAM ${cur?.ram?.usedGB}／${cur?.ram?.totalGB} GB（${ram}%），已經 ${LIMITS.ramMinutes} 分鐘以上都在 ${LIMITS.ramPct}% 以上。
再滿下去 Windows 會大量換頁，正式站回應變慢。${extra}
${tops}

先看有沒有沒關的測試站（node scripts/test-server.js list）、Ollama 是不是載了大模型。降到 ${LIMITS.ramRecoverPct}% 以下會寄恢復信。`,
    `✅ 主機記憶體恢復（${ram}%）`);

  const com = cur && cur.commit ? cur.commit.pct : null;
  const comHigh = prevActive["host-commit"]
    ? com !== null && com >= LIMITS.commitRecoverPct
    : sustained(h, now, LIMITS.commitMinutes, (p) => p.com !== null && p.com >= LIMITS.commitPct);
  add("host-commit", comHigh, com !== null, 360, `🧠 主機認可記憶體快到上限（${com}%）`,
    `認可記憶體（commit）${cur?.commit?.usedGB}／${cur?.commit?.limitGB} GB（${com}%）。到上限時新的記憶體配置會失敗，程式（包括網站）會直接當掉。
${extra}
${tops}

關掉沒在用的測試站、瀏覽器分頁，或把虛擬記憶體（分頁檔）調大。降到 ${LIMITS.commitRecoverPct}% 以下會寄恢復信。`,
    `✅ 主機認可記憶體恢復（${com}%）`);

  const cFree = cur && cur.disks && cur.disks["C:"] ? cur.disks["C:"].freeGB : null;
  const cLow = cFree !== null && (cFree < LIMITS.cFreeGB || (prevActive["host-disk-c"] && cFree < LIMITS.cFreeRecoverGB));
  add("host-disk-c", cLow, cFree !== null, 1440, `💾 主機 C: 剩不到 ${LIMITS.cFreeGB} GB（${cFree} GB）`,
    `C: 只剩 ${cFree} GB。部署的 build 槽、pnpm 快取、Windows 更新都在 C:，滿了部署會失敗。
可以清：舊的 .next-test-* 資料夾（測試站沒關乾淨會留下）、%LOCALAPPDATA%\\pnpm 快取（pnpm store prune）、Windows 的「磁碟清理」。
回到 ${LIMITS.cFreeRecoverGB} GB 以上會寄恢復信。`,
    `✅ 主機 C: 空間恢復（${cFree} GB）`);

  const gt = cur && cur.gpu ? cur.gpu.tempC : null;
  const gpuHot = prevActive["host-gpu-hot"]
    ? gt !== null && gt >= LIMITS.gpuRecoverC
    : sustained(h, now, LIMITS.gpuMinutes, (p) => p.gt !== null && p.gt > LIMITS.gpuTempC);
  add("host-gpu-hot", gpuHot, gt !== null, 360, `🌡️ 主機顯示卡太熱（${gt}°C）`,
    `RTX 3070 ${gt}°C，${LIMITS.gpuMinutes} 分鐘以上都超過 ${LIMITS.gpuTempC}°C（預設的溫度目標，超過就開始降頻）。
使用率 ${cur?.gpu?.util ?? "?"}%、VRAM ${cur?.gpu?.vramUsedMB ?? "?"}／${cur?.gpu?.vramTotalMB ?? "?"} MB、功耗 ${cur?.gpu?.powerW ?? "?"} W、風扇 ${cur?.gpu?.fanPct ?? "?"}%。
同一張卡上有 OBS 直播、Ollama、遊戲。看是不是風扇被灰塵塞住、機殼進風被擋。降到 ${LIMITS.gpuRecoverC}°C 以下會寄恢復信。`,
    `✅ 主機顯示卡溫度恢復（${gt}°C）`);

  const cpuNow = cur ? cur.cpu : null;
  const pegged = sustained(h, now, LIMITS.cpuMinutes, (p) => p.cpu !== null && p.cpu >= LIMITS.cpuPct);
  add("host-cpu-deploy", pegged && Boolean(ctx.deploying), cpuNow !== null, 360, `🔥 主機 CPU 滿載 ${LIMITS.cpuMinutes} 分鐘，部署正在跑`,
    `CPU ${LIMITS.cpuMinutes} 分鐘以上都在 ${LIMITS.cpuPct}% 以上，而且現在正在部署。部署的 build 被搶 CPU 會逾時失敗（11/29 連續失敗 9 次就是這樣）。
${extra}
${tops}

先看測試站（node scripts/test-server.js list）、有沒有別的 build／E2E 在跑。`,
    "✅ 主機 CPU 滿載解除（或部署跑完了）");

  const bad = (state.diskHealth || []).filter((d) => d.status && d.status !== "Healthy");
  add("host-disk-health", bad.length > 0, Array.isArray(state.diskHealth), 1440, `💽 主機硬碟健康狀態不是 Healthy（${bad.map((d) => d.model).join("、")}）`,
    `Windows 回報的磁碟健康狀態：\n${(state.diskHealth || []).map((d) => `  ${d.model}（${d.media}，磁碟 ${d.num}）：${d.status}`).join("\n")}
Warning／Unhealthy 通常是 SMART 預測快壞了。先確認備份（scripts\\backup.ps1）是最新的，再用 CrystalDiskInfo 看細項（要管理員）。`,
    "✅ 主機硬碟健康狀態恢復 Healthy");
  return out;
}

const activeMap = (list) => Object.fromEntries((list || []).map((p) => [p.key, p.active]));

/** 新的一筆併進 host-health.json：current＋24 小時歷史＋24 小時最大值＋problems */
function nextState(prev, sample, extra, ctx = {}) {
  const now = sample.t;
  const history = (prev && Array.isArray(prev.history) ? prev.history : []).filter((p) => now - p.t < KEEP_MS);
  history.push(slim(sample));
  const state = {
    checkedAt: now,
    ok: true,
    error: extra.error || null,
    current: sample,
    max24h: { cpu: max(history, "cpu"), ram: max(history, "ram"), commit: max(history, "com"), gpu: max(history, "gpu"), gpuTempC: max(history, "gt"), vram: max(history, "vram"), cFreeMinGB: min(history, "c") },
    diskHealth: extra.diskHealth !== undefined ? extra.diskHealth : (prev && prev.diskHealth) || null,
    diskHealthAt: extra.diskHealth !== undefined ? now : (prev && prev.diskHealthAt) || null,
    sampler: extra.sampler || null,
    history,
  };
  return { ...state, problems: problems(state, activeMap(prev && prev.problems), ctx) };
}

/** logs/host 裡超過 keepDays 天的檔案刪掉（檔名＝台灣日期） */
function pruneLogs(dir, now = Date.now(), keepDays = KEEP_DAYS) {
  const oldest = twDate(now - keepDays * 86400_000);
  const removed = [];
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return removed;
  }
  for (const f of names) {
    const m = /^(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(f);
    if (m && m[1] < oldest) {
      fs.rmSync(path.join(dir, f), { force: true });
      removed.push(f);
    }
  }
  return removed;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

// ── 取樣器（常駐 PowerShell）──────────────────────────────────────────────────

function createSampler(script, log) {
  let child = null;
  let buf = "";
  let waiting = null;
  let lastSpawn = 0;
  let startCpuMs = null; // 這個取樣器啟動時的 CPU（Add-Type 編譯），之後每次取樣的成本另外算

  const start = () => {
    if (child || Date.now() - lastSpawn < 10 * 60_000) return; // 掛掉的話 10 分鐘內不重開，免得一直開一直死
    lastSpawn = Date.now();
    const ps = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    child = spawn(fs.existsSync(ps) ? ps : "powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      buf += d;
      const m = /(^|\n)E\r?\n/.exec(buf);
      if (!m) return;
      const text = buf.slice(0, m.index);
      buf = buf.slice(m.index + m[0].length);
      if (waiting) waiting.resolve(text);
    });
    let errText = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => { errText = (errText + d).slice(-500); });
    child.stdin.on("error", () => {});
    const me = child;
    child.on("exit", (code) => {
      if (child === me) child = null;
      buf = "";
      if (log) log(`host health: 取樣器結束（code ${code}）${errText ? `：${errText.split("\n")[0]}` : ""}`);
      if (waiting) waiting.reject(new Error("取樣器結束"));
    });
    child.on("error", () => {});
  };

  /** 送一行、等到 E；逾時或取樣器掛掉就丟例外 */
  const sample = (withHealth) => {
    start();
    if (!child) return Promise.reject(new Error("取樣器沒在跑"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting = null;
        reject(new Error("取樣器逾時"));
      }, SAMPLER_TIMEOUT_MS);
      waiting = {
        resolve: (t) => { clearTimeout(timer); waiting = null; resolve(t); },
        reject: (e) => { clearTimeout(timer); waiting = null; reject(e); },
      };
      child.stdin.write(withHealth ? "h\n" : "s\n");
    });
  };

  const stop = () => {
    if (child) child.stdin.end();
  };
  return { sample, stop, get startCpuMs() { return startCpuMs; }, set startCpuMs(v) { startCpuMs = v; } };
}

const NVSMI_ARGS = ["--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,fan.speed,name", "--format=csv,noheader,nounits"];
const nvidiaSmi = () =>
  new Promise((resolve) => {
    execFile("nvidia-smi", NVSMI_ARGS, { timeout: 10_000, windowsHide: true }, (err, stdout) => resolve(err ? null : parseNvidiaSmi(stdout)));
  });

const testServerDirs = () => [...new Set([process.env.KBS_TEST_REGISTRY, path.join(os.tmpdir(), "kbs0830-test")].filter(Boolean))];

/**
 * server.js 呼叫。file＝data/host-health.json、logDir＝logs/host、deployLock＝data/deploying.lock。
 * 不是 Windows 也照跑（只有 Node 量得到的 CPU／RAM／磁碟空間），方便在別台測
 */
function startHostHealthPoller({ file, logDir, deployLock, log, intervalMs = POLL_MS }) {
  fs.mkdirSync(logDir, { recursive: true });
  const sampler = process.platform === "win32" ? createSampler(path.join(__dirname, "host-sampler.ps1"), log) : null;
  let prevCpu = cpuTimes(os.cpus());
  let prevProcs = null;
  let prevAt = Date.now();
  let lastHealthAt = 0;
  let lastPrune = "";
  let running = false;
  let firstSelfMs = null;
  let samples = 0;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const withHealth = Date.now() - lastHealthAt > DISK_HEALTH_EVERY_MS;
      const [samplerText, gpu] = await Promise.all([
        sampler ? sampler.sample(withHealth).catch((e) => { if (log) log(`host health: ${e.message}`); return null; }) : Promise.resolve(null),
        process.platform === "win32" ? nvidiaSmi() : Promise.resolve(null),
      ]);
      const now = Date.now();
      const cpuNow = cpuTimes(os.cpus());
      const s = samplerText !== null ? parseSampler(samplerText) : null;
      const elapsed = now - prevAt;
      const top = s && s.procs.length ? rankPrograms(s.procs, prevProcs, elapsed, os.cpus().length) : null;
      const pids = new Set(s ? s.procs.map((p) => p.pid) : []);
      const sample = buildSample({
        t: now,
        cpu: cpuPct(prevCpu, cpuNow),
        totalMem: os.totalmem(),
        freeMem: os.freemem(),
        sampler: s,
        gpu,
        space: diskSpace(s && Object.keys(s.disks).length ? Object.keys(s.disks).toSorted() : ["C:"]),
        testServers: s ? countTestServers(testServerDirs(), pids) : null,
        top,
      });
      prevCpu = cpuNow;
      prevAt = now;
      if (s && s.procs.length) prevProcs = cpuMap(s.procs);
      if (s && s.diskHealth) lastHealthAt = now;
      // 取樣器自己的成本：啟動（Add-Type 編譯）之後，平均每次取樣花多少 CPU 毫秒
      if (s && s.selfCpuMs !== null) {
        if (firstSelfMs === null) firstSelfMs = s.selfCpuMs;
        else samples++;
      }
      const samplerInfo = s && s.selfCpuMs !== null ? { cpuMs: s.selfCpuMs, startupMs: firstSelfMs, perSampleMs: samples > 0 ? Math.round((s.selfCpuMs - firstSelfMs) / samples) : null } : null;

      fs.appendFileSync(path.join(logDir, `${twDate(now)}.jsonl`), JSON.stringify(sample) + "\n");
      const deploying = deployLock ? (() => { try { return now - fs.statSync(deployLock).mtimeMs < 30 * 60_000; } catch { return false; } })() : false;
      const state = nextState(readJson(file), sample, { diskHealth: s && s.diskHealth ? s.diskHealth : undefined, sampler: samplerInfo, error: sampler && !s ? "取樣器沒有回應（只有 CPU／RAM／磁碟空間）" : null }, { deploying });
      fs.writeFileSync(file, JSON.stringify(state));
      if (twDate(now) !== lastPrune) {
        lastPrune = twDate(now);
        const removed = pruneLogs(logDir, now);
        if (removed.length && log) log(`host health: 刪掉 ${removed.length} 個超過 ${KEEP_DAYS} 天的紀錄`);
      }
    } catch (e) {
      if (log) log(`host health error: ${e && e.message ? e.message : e}`);
    } finally {
      running = false;
    }
  };
  // 第一筆先等一輪（CPU 使用率要兩次相減；也避開前門剛開機、預熱最忙的時候）
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return { stop: () => { clearInterval(timer); if (sampler) sampler.stop(); }, tick };
}

module.exports = {
  LIMITS, WARN, KEEP_DAYS, parseSampler, parseNvidiaSmi, cpuTimes, cpuPct, rankPrograms, cpuMap, countTestServers,
  buildSample, slim, sustained, problems, nextState, pruneLogs, startHostHealthPoller,
};

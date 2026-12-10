import "server-only";
import fs from "node:fs";
import { dataFile, logFile } from "@/shared/server/data-file";
import { twDate } from "@scripts/lib/tw-time.js";

// 維運狀態頁 /status（TODO A4，2026-11-21）的資料。三個來源，都只讀不寫，只公開彙總：
//   - data/uptime.log：watchdog 每 5 分鐘一行「時間 o=origin p=外網 m=維修模式」（2026-11-21 才開始記）
//   - logs/deploy.log：每次部署的開始／成功／失敗／自動退回
//   - logs/watchdog.log：只記異常——自動重啟、外網連不到、runner 重啟
// log 裡的原始訊息（路徑、chunk 檔名、錯誤內容）不出去，只轉成「哪一類、幾點、有沒有自己恢復」。

export interface DayUptime {
  date: string; // YYYY-MM-DD（台灣）
  checks: number; // 不含維修模式
  up: number;
  maint: number;
}

export type DeployResult = "ok" | "failed" | "rollback" | "running";
export interface Deploy {
  start: string; // ISO
  seconds?: number;
  result: DeployResult;
}

export type RestartKind = "site" | "tunnel" | "runner";
export interface RestartEvent {
  time: string; // ISO
  kind: RestartKind;
  /** true＝watchdog 自己救回來；false＝要人處理（或外網那種只能通知） */
  auto: boolean;
}

const taipeiDate = (d: Date) => twDate(d.getTime());

/** uptime.log → 最近 days 天（舊 → 新），沒有紀錄的日子 checks=0 */
export function parseUptime(raw: string, now = new Date(), days = 90): DayUptime[] {
  const out: DayUptime[] = [];
  const index = new Map<string, DayUptime>();
  for (let i = days - 1; i >= 0; i--) {
    const date = taipeiDate(new Date(now.getTime() - i * 86400000));
    const d = { date, checks: 0, up: 0, maint: 0 };
    out.push(d);
    index.set(date, d);
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = /^(\S+) o=([01-]) p=([01-]) m=([01])/.exec(line.trim());
    if (!m) continue;
    const t = new Date(m[1]);
    if (Number.isNaN(t.getTime())) continue;
    const d = index.get(taipeiDate(t));
    if (!d) continue;
    if (m[4] === "1") {
      d.maint++;
      continue;
    }
    d.checks++;
    // origin 好、而且外網沒有失敗（"-"＝那一輪沒檢查外網）才算正常
    if (m[2] === "1" && m[3] !== "0") d.up++;
  }
  return out;
}

/** 這幾天的可用率（0～1）；完全沒有紀錄回 null */
export function availability(days: DayUptime[]): number | null {
  const checks = days.reduce((n, d) => n + d.checks, 0);
  return checks ? days.reduce((n, d) => n + d.up, 0) / checks : null;
}

const LINE = /^﻿?\[([^\]]+)\]\s*(.*)$/;

/** deploy.log → 每次部署（新 → 舊） */
export function parseDeploys(raw: string): Deploy[] {
  const out: Deploy[] = [];
  let cur: (Deploy & { rollback?: boolean }) | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, time, msg] = m;
    if (msg.startsWith("===== Deploy started")) {
      cur = { start: time, result: "running" };
      out.push(cur);
    } else if (!cur) {
      continue;
    } else if (msg.startsWith("[ROLLBACK]")) {
      cur.rollback = true;
    } else if (msg.startsWith("===== Deploy succeeded") || msg.startsWith("===== Deploy FAILED")) {
      cur.result = msg.includes("succeeded") ? "ok" : cur.rollback ? "rollback" : "failed";
      cur.seconds = Math.round((new Date(time).getTime() - new Date(cur.start).getTime()) / 1000);
      delete cur.rollback;
      cur = null;
    }
  }
  // 開始了卻沒有結束、後面又有新的部署：那次是中途斷掉（例如重開機），算失敗
  for (let i = 0; i < out.length - 1; i++) if (out[i].result === "running") out[i].result = "failed";
  return out.reverse();
}

// ── 部署做到哪一步（2026-12-07，工人看板的部署進度條）──────────────────────────────
// deploy.ps1 的頂層訊息（前面沒有縮排的那些；子程式的輸出都是兩格縮排）對到五步：
//   抓程式碼：===== Deploy started、git fetch、建立 .live、build 的是…、pnpm install、render architecture diagrams
//   next build：「next build → <槽>」、build 失敗清快取重 build、TypeScript 型別檢查
//   切換槽：「switching <舊> → <新>」、前門已切到、Cloudflare 清快取
//   驗證：「verifying deployment」
//   完成：===== Deploy succeeded（失敗＝停在出事那一步、result 是 failed／rollback）
export const DEPLOY_STEPS = ["抓程式碼", "next build", "切換槽", "驗證", "完成"] as const;

export interface DeployRun {
  start: string; // ISO
  /** 0～4，對 DEPLOY_STEPS */
  step: number;
  result: DeployResult;
  /** 最後一行的時間 */
  lastAt: string;
}

/** 一行頂層訊息是哪一步開始；不是分界的行回 null */
export function deployStepOf(msg: string): number | null {
  if (msg.startsWith("===== Deploy started")) return 0;
  if (msg.startsWith("next build") || msg.startsWith("清掉快取重 build")) return 1;
  if (msg.startsWith("switching ") || msg.startsWith("前門已切到")) return 2;
  if (msg.startsWith("verifying deployment")) return 3;
  if (msg.startsWith("===== Deploy succeeded")) return 4;
  return null;
}

/** deploy.log（或它的尾巴）→ 最後一輪部署做到哪；沒有 Deploy started 回 null */
export function parseLastDeployRun(raw: string): DeployRun | null {
  const lines = raw.split(/\r?\n/);
  // 跟 LINE 不同：保留訊息前面的縮排（LINE 的 \s* 會吃掉），才分得出頂層訊息跟子程式的輸出
  const RAW_LINE = /^﻿?\[([^\]]+)\] ?(.*)$/;
  let from = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (RAW_LINE.exec(lines[i])?.[2].startsWith("===== Deploy started")) {
      from = i;
      break;
    }
  }
  if (from < 0) return null;
  let run: DeployRun | null = null;
  let rollback = false;
  for (const line of lines.slice(from)) {
    const m = RAW_LINE.exec(line);
    if (!m) continue;
    const [, time, msg] = m;
    if (!run) {
      run = { start: time, step: 0, result: "running", lastAt: time };
      continue;
    }
    run.lastAt = time;
    if (/^\s/.test(msg)) continue; // 子程式的輸出（兩格縮排）
    if (msg.startsWith("[ROLLBACK]")) rollback = true;
    if (msg.startsWith("===== Deploy FAILED")) {
      run.result = rollback ? "rollback" : "failed";
      break;
    }
    const step = deployStepOf(msg);
    if (step !== null) run.step = Math.max(run.step, step); // 只往前走（重 build 不會退回去）
    if (step === 4) {
      run.result = "ok";
      break;
    }
  }
  return run;
}

/**
 * 讀檔案尾巴，直到包含 marker 為止（從 256KB 開始加倍，最多 maxBytes）。deploy.log 2.7MB、部署中每 15 秒就變一次，
 * 不要每次都整份讀；pnpm install 那種輸出很多的部署，一輪可能超過 256KB 才往前多讀
 */
export function readTail(file: string, marker: string, maxBytes = 4 << 20): string {
  const fd = fs.openSync(file, "r");
  try {
    const size = fs.fstatSync(fd).size;
    for (let want = 256 << 10; ; want *= 2) {
      const len = Math.min(size, want, maxBytes);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      const text = buf.toString("utf8");
      if (text.includes(marker) || len >= size || len >= maxBytes) return text;
    }
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * 成功部署平常要多久：最近 n 次成功的平均（秒）跟用了幾次（deploys 是新 → 舊）。
 * 用平均不用中位數：部署只看最近 5 次，一次很慢的（例如 pnpm install）就該讓估計變保守
 */
export function recentDeployAverage(deploys: Deploy[], n = 5): { seconds: number; samples: number } | null {
  const xs = deploys.filter((d) => d.result === "ok" && d.seconds !== undefined && d.seconds > 0).slice(0, n).map((d) => d.seconds!);
  if (xs.length === 0) return null;
  return { seconds: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), samples: xs.length };
}

/** watchdog.log → 自動重啟／外網斷線／runner 事件（新 → 舊） */
export function parseRestarts(raw: string): RestartEvent[] {
  const out: RestartEvent[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, time, msg] = m;
    let ev: Omit<RestartEvent, "time"> | null = null;
    if (msg.startsWith("[RECOVERED]")) ev = { kind: msg.includes("runner") ? "runner" : "site", auto: true };
    else if (msg.startsWith("[FAILED]")) {
      if (msg.includes("外網")) ev = { kind: "tunnel", auto: false };
      else if (msg.includes("runner")) ev = { kind: "runner", auto: false };
      else if (msg.includes("網站")) ev = { kind: "site", auto: false };
    }
    if (ev) out.push({ time, ...ev });
  }
  return out.reverse();
}

// ── 讀檔（依修改時間快取：deploy.log 1MB 多，不要每個請求都重新解析）────────────────
const cache = new Map<string, { key: string; value: unknown }>();
function readCached<T>(file: string, parse: (raw: string) => T, fallback: T): T {
  try {
    const st = fs.statSync(file);
    const key = `${st.mtimeMs}:${st.size}`;
    const hit = cache.get(file);
    if (hit && hit.key === key) return hit.value as T;
    const value = parse(fs.readFileSync(file, "utf8"));
    cache.set(file, { key, value });
    return value;
  } catch {
    return fallback;
  }
}

const uptimeFile = () => dataFile("UPTIME_FILE", "uptime.log");

export function readUptime(days = 90): DayUptime[] {
  // 日期跟著今天走，不能整份快取結果：快取原始字串，每次重新切天
  const raw = readCached(uptimeFile(), (r) => r, "");
  return parseUptime(raw, new Date(), days);
}

export function readDeploys(): Deploy[] {
  return readCached(logFile("deploy.log"), parseDeploys, []);
}

/** logs/deploy.log 最後一輪做到哪（只讀尾巴；依修改時間快取） */
export function readLastDeployRun(): DeployRun | null {
  const file = logFile("deploy.log");
  try {
    const st = fs.statSync(file);
    const key = `tail:${st.mtimeMs}:${st.size}`;
    const hit = cache.get(`${file}#last`);
    if (hit && hit.key === key) return hit.value as DeployRun | null;
    const value = parseLastDeployRun(readTail(file, "===== Deploy started"));
    cache.set(`${file}#last`, { key, value });
    return value;
  } catch {
    return null;
  }
}

export function readRestarts(): RestartEvent[] {
  return readCached(logFile("watchdog.log"), parseRestarts, []);
}

/** uptime.log 第一筆的時間（「從哪天開始記」）；沒有回 null */
export function uptimeSince(): string | null {
  const raw = readCached(uptimeFile(), (r) => r, "");
  const first = /^(\S+) o=/m.exec(raw);
  return first ? first[1] : null;
}

interface StatusSummary {
  deploys90: number;
  okDeploys90: number;
  rollbacks90: number;
  autoRestarts90: number;
  /** 近 90 天成功部署花的時間的中位數（秒） */
  medianDeploySeconds: number | null;
  lastDeploy: Deploy | undefined;
  /** 這次 server 啟動多久了（秒） */
  processUptime: number;
}

/** 頁面上的數字（「現在」在這裡取，元件裡不能呼叫 Date.now） */
export function summarizeStatus(deploys: Deploy[], restarts: RestartEvent[], now = Date.now()): StatusSummary {
  const within = (iso: string) => now - new Date(iso).getTime() < 90 * 86400000;
  const recent = deploys.filter((d) => within(d.start) && d.result !== "running");
  const okSeconds = recent
    .filter((d) => d.result === "ok" && d.seconds !== undefined)
    .map((d) => d.seconds!)
    .sort((a, b) => a - b);
  return {
    deploys90: recent.length,
    okDeploys90: recent.filter((d) => d.result === "ok").length,
    rollbacks90: recent.filter((d) => d.result === "rollback").length,
    autoRestarts90: restarts.filter((r) => within(r.time) && r.auto).length,
    medianDeploySeconds: okSeconds.length ? okSeconds[Math.floor(okSeconds.length / 2)] : null,
    lastDeploy: deploys.find((d) => d.result !== "running"),
    processUptime: Math.round(process.uptime()),
  };
}

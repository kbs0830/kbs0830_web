import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { describeExit, findReports, listReports, pruneReports, reportDirOf, workerReportArgs } from "./node-reports.js";

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "node-reports-test-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

/** 假報告：Node 預設檔名 report.YYYYMMDD.HHMMSS.<pid>.0.<序號>.json */
function fake(pid: number, sec: number) {
  const name = `report.20261213.0300${String(sec).padStart(2, "0")}.${pid}.0.001.json`;
  const file = path.join(dir, name);
  fs.writeFileSync(file, "{}");
  const t = new Date(Date.UTC(2026, 11, 13, 3, 0, sec));
  fs.utimesSync(file, t, t);
  return name;
}

describe("node-reports：選項", () => {
  it("worker 帶 fatal error／uncaught exception、不放環境變數（金鑰）與網路介面、寫到指定資料夾", () => {
    const args = workerReportArgs("D:\\x\\logs\\node-reports");
    expect(args).toContain("--report-on-fatalerror");
    expect(args).toContain("--report-uncaught-exception");
    expect(args).toContain("--report-exclude-env");
    expect(args).toContain("--report-exclude-network");
    expect(args).toContain("--report-directory=D:\\x\\logs\\node-reports");
    // 不指定檔名：Node 預設的就帶時間和 pid，指定的話每次同名互蓋
    expect(args.some((a) => a.startsWith("--report-filename"))).toBe(false);
    expect(reportDirOf(path.join("a", "logs"))).toBe(path.join("a", "logs", "node-reports"));
  });
});

describe("node-reports：列出、輪替、找 pid", () => {
  it("只認 Node 報告的檔名，新→舊", () => {
    fake(100, 1);
    fake(200, 3);
    fake(300, 2);
    fs.writeFileSync(path.join(dir, "notes.txt"), "x");
    fs.writeFileSync(path.join(dir, "report.json"), "x");
    expect(listReports(dir).map((r) => r.pid)).toEqual([200, 300, 100]);
  });

  it("只留最新 N 份，其他刪掉", () => {
    for (let i = 0; i < 13; i++) fake(1000 + i, i);
    const removed = pruneReports(dir, 10);
    expect(removed).toHaveLength(3);
    expect(listReports(dir).map((r) => r.pid)).toEqual(Array.from({ length: 10 }, (_, i) => 1012 - i));
    expect(fs.readdirSync(dir)).toHaveLength(10);
  });

  it("資料夾不存在不丟例外", () => {
    expect(listReports(path.join(dir, "nope"))).toEqual([]);
    expect(pruneReports(path.join(dir, "nope"))).toEqual([]);
  });

  it("找某個 pid 的報告", () => {
    fake(42, 1);
    fake(43, 2);
    expect(findReports(dir, 42).map((r) => r.name)).toEqual(["report.20261213.030001.42.0.001.json"]);
    expect(findReports(dir, 7)).toEqual([]);
  });
});

describe("node-reports：server.log 那一行", () => {
  it("有報告給路徑", () => {
    const name = fake(9180, 1);
    const line = describeExit({ dir, pid: 9180, code: 134, slot: ".live/.next-a" });
    expect(line).toContain("Node 診斷報告");
    expect(line).toContain(path.join(dir, name));
  });

  it("存取違規沒有報告：說為什麼、去 logs/health 找", () => {
    const line = describeExit({ dir, pid: 9180, code: 3221225477, slot: ".live/.next-a", healthDir: "L\\health" });
    expect(line).toContain("0xC0000005");
    expect(line).toContain("沒有 Node 診斷報告");
    expect(line).toContain("原生崩潰");
    expect(line).toContain("L\\health");
    expect(line).toContain("pid 9180");
  });
});

// 實際開 node 子行程：確認選項真的有用（跟 kbs-ops 寫的對得上）
describe("node-reports：真的 node 行程", () => {
  const run = (code: string, extra: string[] = []) =>
    spawnSync(process.execPath, [...workerReportArgs(dir), ...extra, "-e", code], { encoding: "utf8", timeout: 60_000 });

  it("記憶體不足（fatal error）會寫報告，而且不含環境變數", () => {
    const r = run("const a=[];for(;;)a.push(new Array(1e5).fill(0))", ["--max-old-space-size=30"]);
    expect(r.status).not.toBe(0);
    const found = findReports(dir, r.pid ?? -1);
    expect(found).toHaveLength(1);
    const rep = JSON.parse(fs.readFileSync(found[0].file, "utf8"));
    expect(rep.header.trigger).toBe("OOMError");
    expect(rep.environmentVariables).toBeUndefined();
  });

  it("沒有處理器的例外會寫報告；有 uncaughtException 處理器就不寫", () => {
    const a = run("throw new Error('boom')");
    expect(findReports(dir, a.pid ?? -1)).toHaveLength(1);
    const b = run("process.on('uncaughtException',()=>process.exit(7));throw new Error('boom')");
    expect(b.status).toBe(7);
    expect(findReports(dir, b.pid ?? -1)).toHaveLength(0);
  });

  // 12/13 那次的 exit code。用實驗中的 node:ffi 讀位址 16 造出真的存取違規：Node 沒機會寫報告（限制記在 node-reports.js 開頭）
  it.runIf(process.platform === "win32")("存取違規（0xC0000005）：不會有報告", () => {
    const r = run("require('node:ffi').getInt32(16n)", ["--no-warnings"]);
    if (r.status !== 3221225477) return; // 這版 Node 沒有 node:ffi 或行為改了：不判斷
    expect(findReports(dir, r.pid ?? -1)).toHaveLength(0);
  });
});

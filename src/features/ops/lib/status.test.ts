import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { availability, DEPLOY_STEPS, deployStepOf, parseDeploys, parseLastDeployRun, parseRestarts, parseUptime, readTail, recentDeployAverage } from "@/features/ops/lib/status";
import { incidents } from "@/features/ops/lib/incidents";

describe("status：可用率", () => {
  const now = new Date("2026-11-21T12:00:00+08:00");
  const raw = [
    "2026-11-21T00:00:01+08:00 o=1 p=1 m=0",
    "2026-11-21T00:05:01+08:00 o=0 p=- m=0", // origin 掛了（外網沒檢查）＝不可用
    "2026-11-21T00:10:01+08:00 o=1 p=0 m=0", // 外網連不到＝不可用
    "2026-11-21T00:15:01+08:00 o=- p=- m=1", // 維修模式不計
    "2026-11-20T23:59:00+08:00 o=1 p=1 m=0",
    "垃圾行",
    "2026-08-01T00:00:00+08:00 o=1 p=1 m=0", // 超過 90 天，不算
  ].join("\r\n");

  it("每天的檢查次數、正常次數、維修次數", () => {
    const days = parseUptime(raw, now, 90);
    expect(days).toHaveLength(90);
    expect(days.at(-1)).toEqual({ date: "2026-11-21", checks: 3, up: 1, maint: 1 });
    expect(days.at(-2)).toEqual({ date: "2026-11-20", checks: 1, up: 1, maint: 0 });
    expect(days[0].checks).toBe(0);
  });

  it("可用率只算有紀錄的檢查；完全沒紀錄回 null", () => {
    const days = parseUptime(raw, now, 90);
    expect(availability(days)).toBeCloseTo(2 / 4);
    expect(availability(days.slice(0, 10))).toBeNull();
  });

  it("日期用台灣時間切", () => {
    const [d] = parseUptime("2026-11-20T16:30:00Z o=1 p=1 m=0", now, 1);
    expect(d).toEqual({ date: "2026-11-21", checks: 1, up: 1, maint: 0 });
  });
});

describe("status：部署紀錄", () => {
  const raw = [
    "﻿[2026-11-03T00:40:00.1+08:00] ===== Deploy started =====",
    "[2026-11-03T00:40:25.1+08:00] ===== Deploy FAILED =====",
    "[2026-11-03T00:45:00.1+08:00] ===== Deploy started =====",
    "[2026-11-03T00:47:09.1+08:00] [ROLLBACK] 健檢沒過，指回 .next-a",
    "[2026-11-03T00:47:12.1+08:00] ===== Deploy FAILED =====",
    "[2026-11-04T10:00:00.1+08:00] ===== Deploy started =====", // 沒結束、後面又開始＝中途斷掉
    "[2026-11-21T22:04:32.4+08:00] ===== Deploy started =====",
    "[2026-11-21T22:04:40.0+08:00]   next build → .next-a",
    "[2026-11-21T22:04:57.5+08:00] ===== Deploy succeeded — https://kbs0830.com updated =====",
    "[2026-11-21T22:10:00.0+08:00] ===== Deploy started =====", // 最後一筆還在跑
  ].join("\n");

  it("成功／失敗／自動退回／中途斷掉／進行中，新的在前", () => {
    const d = parseDeploys(raw);
    expect(d.map((x) => x.result)).toEqual(["running", "ok", "failed", "rollback", "failed"]);
    expect(d[1].seconds).toBe(25);
    expect(d[3].seconds).toBe(132);
  });
});

describe("status：自動重啟紀錄", () => {
  it("分類成網站／外網／runner，原始訊息不出去", () => {
    const raw = [
      "[2026-07-13T13:11:12+08:00] [WARN] 健康檢查失敗：首頁在 10 秒內沒有正常回應",
      "[2026-07-13T13:11:16+08:00] [RECOVERED] 重啟後恢復正常：首頁與 JS chunk 都正常",
      "[2026-08-30T10:00:00+08:00] [RECOVERED] GitHub Actions runner 重啟後恢復",
      "[2026-11-13T01:47:34+08:00] [FAILED] origin 正常但外網連不到：Chunk /_next/static/chunks/x.js 回傳 ",
      "[2026-11-14T01:00:00+08:00] [FAILED] 網站重啟後仍然異常：xxx —— 需要人工介入",
      "[2026-11-21T09:00:00+08:00] [RADAR] 雷達離線 20 分鐘",
    ].join("\n");
    const ev = parseRestarts(raw);
    expect(ev).toEqual([
      { time: "2026-11-14T01:00:00+08:00", kind: "site", auto: false },
      { time: "2026-11-13T01:47:34+08:00", kind: "tunnel", auto: false },
      { time: "2026-08-30T10:00:00+08:00", kind: "runner", auto: true },
      { time: "2026-07-13T13:11:16+08:00", kind: "site", auto: true },
    ]);
    expect(JSON.stringify(ev)).not.toContain("chunks");
  });
});

describe("事故報告", () => {
  it("id 不重複、新的在前、欄位都有寫", () => {
    expect(new Set(incidents.map((i) => i.id)).size).toBe(incidents.length);
    const dates = incidents.map((i) => i.date);
    expect(dates.toSorted().toReversed()).toEqual(dates);
    for (const i of incidents) for (const k of ["title", "duration", "impact", "detection", "cause", "fix", "prevention"] as const) expect(i[k]).toBeTruthy();
  });

  it("隱私：沒有內網 IP、本名、信箱", () => {
    expect(JSON.stringify(incidents)).not.toMatch(/192\.168\.|李秉威|@[a-z0-9-]+\.[a-z]|otemon/i);
  });
});

describe("status：頁面數字", () => {
  it("只算近 90 天、進行中的不算、中位數", async () => {
    const { summarizeStatus } = await import("@/features/ops/lib/status");
    const now = new Date("2026-11-21T12:00:00+08:00").getTime();
    const s = summarizeStatus(
      [
        { start: "2026-11-21T11:00:00+08:00", result: "running" },
        { start: "2026-11-20T10:00:00+08:00", result: "ok", seconds: 30 },
        { start: "2026-11-19T10:00:00+08:00", result: "ok", seconds: 50 },
        { start: "2026-11-18T10:00:00+08:00", result: "rollback", seconds: 120 },
        { start: "2026-11-17T10:00:00+08:00", result: "ok", seconds: 40 },
        { start: "2026-07-01T10:00:00+08:00", result: "ok", seconds: 999 },
      ],
      [
        { time: "2026-11-01T00:00:00+08:00", kind: "site", auto: true },
        { time: "2026-11-02T00:00:00+08:00", kind: "tunnel", auto: false },
        { time: "2026-07-01T00:00:00+08:00", kind: "site", auto: true },
      ],
      now,
    );
    expect(s).toMatchObject({ deploys90: 4, okDeploys90: 3, rollbacks90: 1, autoRestarts90: 1, medianDeploySeconds: 40 });
    expect(s.lastDeploy?.start).toBe("2026-11-20T10:00:00+08:00");
  });
});

describe("status：部署做到哪一步（工人看板的部署進度條，2026-12-07）", () => {
  const log = (lines: [string, string][]) => lines.map(([t, m]) => `[2026-12-07T05:${t}+08:00] ${m}`).join("\r\n");
  const prev = log([
    ["00:00", "===== Deploy started ====="],
    ["01:00", "===== Deploy succeeded — https://kbs0830.com updated ====="],
  ]);
  // deploy.ps1 實際的頂層訊息順序（2026-12-07 的 deploy.log）
  const flow = [
    "git fetch origin main",
    "build 的是 71f18cc5 feat(admin/workers): …（.live：只有已 push 的程式碼）",
    "render architecture diagrams",
    "next build → .live/.next-b（線上是 .live/.next-a，照常服務）",
    "TypeScript 型別檢查通過",
    "switching .live/.next-a → .live/.next-b",
    "前門已切到 .live/.next-b（沒有停站；舊版還開著，等健檢結果決定 commit 或 rollback）",
    "Cloudflare 快取已清除（首頁＋52 個路徑 prefix，保留 /_next/static）",
    "verifying deployment",
  ];
  const expected = [0, 0, 0, 1, 1, 2, 2, 2, 3];

  it.each(flow.map((m, i) => [m, expected[i], i] as const))("最後一行是「%s」→ 第 %i 步，還在跑", (_m, step, i) => {
    const upto = flow.slice(0, i + 1);
    const raw = `${prev}\r\n${log([["10:00", "===== Deploy started ====="], ...upto.map((m, i) => [`10:${String(i + 1).padStart(2, "0")}`, m] as [string, string])])}`;
    const run = parseLastDeployRun(raw);
    expect(run).toMatchObject({ start: "2026-12-07T05:10:00+08:00", step, result: "running" });
    expect(run!.lastAt).toBe(`2026-12-07T05:10:${String(upto.length).padStart(2, "0")}+08:00`);
  });

  it("五步的名字", () => {
    expect([...DEPLOY_STEPS]).toEqual(["抓程式碼", "next build", "切換槽", "驗證", "完成"]);
  });

  it("成功＝第 4 步「完成」；失敗停在出事那一步、有 ROLLBACK 是 rollback", () => {
    expect(parseLastDeployRun(prev)).toMatchObject({ step: 4, result: "ok" });
    const failed = log([
      ["00:00", "===== Deploy started ====="],
      ["00:05", "next build → .live/.next-a"],
      ["00:50", "[FAILED] build 失敗"],
      ["00:51", "===== Deploy FAILED ====="],
    ]);
    expect(parseLastDeployRun(failed)).toMatchObject({ step: 1, result: "failed" });
    const rolled = log([
      ["00:00", "===== Deploy started ====="],
      ["00:05", "next build → .live/.next-a"],
      ["01:00", "switching .live/.next-b → .live/.next-a"],
      ["01:10", "verifying deployment"],
      ["01:20", "[ROLLBACK] 健檢沒過，指回 .live/.next-b"],
      ["01:30", "===== Deploy FAILED ====="],
    ]);
    expect(parseLastDeployRun(rolled)).toMatchObject({ step: 3, result: "rollback" });
  });

  it("子程式的輸出（兩格縮排）不算步驟；清快取重 build 不會退回去", () => {
    const raw = log([
      ["00:00", "===== Deploy started ====="],
      ["00:01", "  verifying deployment 這是子程式印的"],
      ["00:02", "  switching 也是"],
      ["00:03", "next build → .live/.next-a"],
      ["00:30", "[WARN] build 失敗（exit 1），清掉 .live/.next-a 的快取，從頭再 build 一次"],
      ["00:31", "清掉快取重 build 成功（上一次失敗是快取壞掉）"],
    ]);
    expect(parseLastDeployRun(raw)).toMatchObject({ step: 1, result: "running" });
    expect(deployStepOf("  next build")).toBeNull();
  });

  it("沒有 Deploy started 回 null", () => {
    expect(parseLastDeployRun("")).toBeNull();
    expect(parseLastDeployRun("[2026-12-07T05:00:00+08:00] git fetch origin main")).toBeNull();
  });

  it("recentDeployAverage：最近 5 次成功的平均，失敗的、還在跑的不算", () => {
    const d = (seconds: number | undefined, result: "ok" | "failed" | "running" = "ok") => ({ start: "x", seconds, result });
    expect(recentDeployAverage([d(undefined, "running"), d(60), d(999, "failed"), d(80), d(70), d(50), d(90), d(1000)])).toEqual({ seconds: 70, samples: 5 });
    expect(recentDeployAverage([d(undefined, "running")])).toBeNull();
  });

  it("readTail：從尾巴讀到包含 marker 為止（log 比 256KB 大、最後一輪在很前面也讀得到）", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "status-tail-"));
    try {
      const file = path.join(dir, "deploy.log");
      const filler = "[2026-12-07T05:00:01+08:00]   pnpm 輸出一行很長的字".repeat(4) + "\n";
      fs.writeFileSync(file, `old\n[2026-12-07T05:00:00+08:00] ===== Deploy started =====\n${filler.repeat(4000)}`);
      expect(fs.statSync(file).size).toBeGreaterThan(256 << 10);
      expect(readTail(file, "===== Deploy started")).toContain("===== Deploy started");
      expect(Buffer.byteLength(readTail(file, "找不到的字", 300 << 10))).toBeLessThanOrEqual(300 << 10);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

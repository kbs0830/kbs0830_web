import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createStallDetector, suspectStuck, latestMtime, runStallWatched } = require("./build-watch.js") as typeof import("./build-watch.js");

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("build 卡住偵測（2026-12-13）", () => {
  it("沒有任何新寫入超過門檻＝卡住；有新寫入就重新計時", () => {
    let t = 1_000_000;
    const d = createStallDetector({ stallMs: 15 * 60_000, now: () => t });
    expect(d.observe(0).stalled).toBe(false);
    t += 14 * 60_000;
    expect(d.observe(0).stalled).toBe(false);
    t += 2 * 60_000; // 16 分鐘都沒動
    const r = d.observe(0);
    expect(r.stalled).toBe(true);
    expect(Math.round(r.idleMs / 60_000)).toBe(16);
    // 另一個 build：中途有寫入就不算
    t = 5_000_000;
    const d2 = createStallDetector({ stallMs: 15 * 60_000, now: () => t });
    t += 10 * 60_000;
    expect(d2.observe(t).stalled).toBe(false); // 剛寫入
    t += 10 * 60_000;
    expect(d2.observe(t - 10 * 60_000).stalled).toBe(false); // 距離最後寫入 10 分鐘
    t += 6 * 60_000;
    expect(d2.observe(t - 16 * 60_000).stalled).toBe(true);
  });

  it("suspectStuck：用 progressAt／E2E progress.at／startedAt 中最新的", () => {
    const now = 10_000_000;
    const min = 60_000;
    expect(suspectStuck({ startedAt: now - 20 * min }, now, 15 * min).stuck).toBe(true);
    expect(suspectStuck({ startedAt: now - 20 * min, progressAt: now - 2 * min }, now, 15 * min).stuck).toBe(false);
    expect(suspectStuck({ startedAt: now - 60 * min, progress: { at: now - 3 * min } }, now, 15 * min).stuck).toBe(false);
    expect(suspectStuck({ enqueuedAt: now - 99 * min }, now, 15 * min).stuck).toBe(false); // 還在排隊不算
  });

  it("latestMtime：資料夾第一層的新檔也算，不存在的路徑略過", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bw-"));
    try {
      const f = path.join(dir, "a.txt");
      fs.writeFileSync(f, "x");
      const old = new Date(Date.now() - 3600_000);
      fs.utimesSync(f, old, old);
      fs.utimesSync(dir, old, old);
      expect(latestMtime([path.join(dir, "nope")])).toBe(0);
      expect(latestMtime([dir])).toBeLessThan(Date.now() - 3000_000);
      fs.writeFileSync(path.join(dir, "b.txt"), "y");
      expect(latestMtime([dir])).toBeGreaterThan(Date.now() - 60_000);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("runStallWatched：子程序一直不動（模擬卡住的 postcss）→ 砍掉、回報原因", async () => {
    let spawned = 0;
    const r = await runStallWatched(["-e", "setTimeout(()=>{}, 600000)"], {
      stallMs: 300,
      checkMs: 50,
      progress: () => 0, // 永遠沒有新寫入
      onSpawn: (c) => (spawned = c.pid ?? 0),
      stdio: "ignore",
    });
    expect(r.stalled).toMatch(/沒有任何新寫入/);
    expect(r.code).toBe(1);
    await new Promise((res) => setTimeout(res, 300));
    expect(spawned).toBeGreaterThan(0);
    expect(alive(spawned)).toBe(false);
  });

  it("runStallWatched：有持續寫入就不砍，正常結束回 exit code", async () => {
    let n = 0;
    const r = await runStallWatched(["-e", "setTimeout(()=>process.exit(0), 700)"], {
      stallMs: 300,
      checkMs: 50,
      progress: () => Date.now() + ++n, // 每次都有新寫入
      stdio: "ignore",
    });
    expect(r.stalled).toBeUndefined();
    expect(r.code).toBe(0);
  });
});

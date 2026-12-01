import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createDeployTracker, isDeploying, readFrontdoorPid } from "./obs-deploy-watch.js";

describe("obs-deploy-watch tracker", () => {
  it("部署開始→結束：只刷新一次，done 之後不再刷", () => {
    const t = createDeployTracker();
    expect(t.observe({ deploying: false, pid: 1 }).pending).toBe(false);
    const during = t.observe({ deploying: true, pid: 1 });
    expect(during.pending).toBe(false); // 部署中不刷
    expect(during.busy).toBe(true);
    expect(t.observe({ deploying: false, pid: 1 }).pending).toBe(true); // 結束 → 刷
    t.done();
    expect(t.observe({ deploying: false, pid: 1 }).pending).toBe(false);
  });

  it("刷新失敗（沒呼叫 done）下一輪還會要求刷新", () => {
    const t = createDeployTracker();
    t.observe({ deploying: true, pid: 1 });
    expect(t.observe({ deploying: false, pid: 1 }).pending).toBe(true);
    expect(t.observe({ deploying: false, pid: 1 }).pending).toBe(true);
  });

  it("前門 pid 變了（沒有部署鎖）也刷一次", () => {
    const t = createDeployTracker();
    t.observe({ deploying: false, pid: 10 });
    const s = t.observe({ deploying: false, pid: 11 });
    expect(s.pending).toBe(true);
    expect(s.reason).toContain("10 → 11");
    t.done();
    expect(t.observe({ deploying: false, pid: 11 }).pending).toBe(false);
  });

  it("部署期間前門重啟：結束後仍只刷一次；讀不到 pid 不算變", () => {
    const t = createDeployTracker();
    t.observe({ deploying: false, pid: 10 });
    t.observe({ deploying: true, pid: 10 });
    t.observe({ deploying: true, pid: null });
    t.observe({ deploying: true, pid: 11 });
    expect(t.observe({ deploying: false, pid: 11 }).pending).toBe(true);
    t.done();
    expect(t.observe({ deploying: false, pid: 11 }).pending).toBe(false);
  });

  it("pid 讀不到不會觸發", () => {
    const t = createDeployTracker();
    t.observe({ deploying: false, pid: 10 });
    expect(t.observe({ deploying: false, pid: null }).pending).toBe(false);
    expect(t.observe({ deploying: false, pid: 10 }).pending).toBe(false);
  });
});

describe("obs-deploy-watch 讀檔", () => {
  it("部署鎖與 pid", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "obsw-"));
    try {
      expect(isDeploying(dir)).toBe(false);
      expect(readFrontdoorPid(dir)).toBeNull();
      fs.writeFileSync(path.join(dir, "deploying.lock"), "x");
      fs.writeFileSync(path.join(dir, "frontdoor-code.json"), JSON.stringify({ pid: 42 }));
      expect(isDeploying(dir)).toBe(true);
      expect(isDeploying(dir, Date.now() + 31 * 60_000)).toBe(false); // 過期的鎖
      expect(readFrontdoorPid(dir)).toBe(42);
      fs.writeFileSync(path.join(dir, "frontdoor-code.json"), "{broken");
      expect(readFrontdoorPid(dir)).toBeNull();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

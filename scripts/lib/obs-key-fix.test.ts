import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkAndFix, classifyUrl, createKeyTracker, withKey, writeStatus } from "./obs-key-fix.js";

const KEY = "Abc123+/xyz";
const BASE = "https://kbs0830.com/radar/live";

describe("classifyUrl", () => {
  it("沒有 k= → missing；k= 空 → missing", () => {
    expect(classifyUrl(BASE, KEY)).toBe("missing");
    expect(classifyUrl(`${BASE}?obs=1&k=`, KEY)).toBe("missing");
  });
  it("k= 對／錯", () => {
    expect(classifyUrl(`${BASE}?k=${encodeURIComponent(KEY)}`, KEY)).toBe("ok");
    expect(classifyUrl(`${BASE}?obs=1&k=old`, KEY)).toBe("wrong");
  });
  it("不是 /radar/live → other；本機沒金鑰 → nokey；壞網址 → other", () => {
    expect(classifyUrl("https://kbs0830.com/radar", KEY)).toBe("other");
    expect(classifyUrl(BASE, "")).toBe("nokey");
    expect(classifyUrl("not a url", KEY)).toBe("other");
    expect(classifyUrl(`${BASE}/?k=${encodeURIComponent(KEY)}`, KEY)).toBe("ok");
  });
});

describe("withKey", () => {
  it("補上 k=，其他參數原樣保留", () => {
    expect(withKey(`${BASE}?obs=1&obsin=音樂`, "K1")).toBe(`${BASE}?obs=1&obsin=音樂&k=K1`);
  });
  it("換掉舊的 k=、保留 hash", () => {
    expect(withKey(`${BASE}?k=old&obs=1#x`, "K1")).toBe(`${BASE}?obs=1&k=K1#x`);
  });
  it("金鑰會 URL 編碼，且分類回 ok", () => {
    const u = withKey(BASE, KEY);
    expect(u).not.toContain(KEY);
    expect(classifyUrl(u, KEY)).toBe("ok");
  });
});

function fakeObs(initial: string, opts: { failGet?: boolean; failSet?: boolean; ignoreSet?: boolean } = {}) {
  let url = initial;
  const sets: string[] = [];
  return {
    sets,
    getUrl: async () => {
      if (opts.failGet) throw new Error("x");
      return url;
    },
    setUrl: async (u: string) => {
      if (opts.failSet) throw new Error("x");
      sets.push(u);
      if (!opts.ignoreSet) url = u;
    },
  };
}

describe("checkAndFix", () => {
  it("正確 → ok，不寫", async () => {
    const o = fakeObs(withKey(BASE, KEY));
    expect(await checkAndFix(o, KEY)).toEqual({ status: "ok", reason: "ok" });
    expect(o.sets).toHaveLength(0);
  });
  it("缺金鑰 → 補回 fixed", async () => {
    const o = fakeObs(BASE);
    expect(await checkAndFix(o, KEY)).toEqual({ status: "fixed", reason: "fixed" });
    expect(o.sets).toHaveLength(1);
  });
  it("dry-run 不寫", async () => {
    const o = fakeObs(BASE);
    expect((await checkAndFix(o, KEY, { dry: true })).reason).toBe("would-fix");
    expect(o.sets).toHaveLength(0);
  });
  it("各種失敗", async () => {
    expect((await checkAndFix(fakeObs(BASE, { failGet: true }), KEY)).reason).toBe("obs-unreachable");
    expect((await checkAndFix(fakeObs(BASE, { failSet: true }), KEY)).reason).toBe("fix-failed");
    expect((await checkAndFix(fakeObs(BASE, { ignoreSet: true }), KEY)).reason).toBe("verify-failed");
    expect((await checkAndFix(fakeObs("https://x.com/"), KEY)).reason).toBe("not-live-url");
    expect((await checkAndFix(fakeObs(BASE), "")).reason).toBe("no-env-key");
  });
});

describe("createKeyTracker", () => {
  const fail = { status: "fail", reason: "obs-unreachable" } as const;
  it("連續失敗未滿 10 分鐘不告警，滿了才告警，之後冷卻 3 小時", () => {
    const t = createKeyTracker();
    const m = 60_000;
    expect(t.observe(fail, 0).alert).toBe(false);
    expect(t.observe(fail, 9 * m).alert).toBe(false);
    expect(t.observe(fail, 10 * m).alert).toBe(true);
    expect(t.observe(fail, 15 * m).alert).toBe(false);
    expect(t.observe(fail, 10 * m + 3 * 60 * m).alert).toBe(true);
  });
  it("中途恢復就歸零，補回會記下時間", () => {
    const t = createKeyTracker();
    t.observe(fail, 0);
    expect(t.observe({ status: "fixed", reason: "fixed" }, 5000)).toMatchObject({ alert: false, failing: false, fixedAt: 5000 });
    expect(t.observe(fail, 20 * 60_000).alert).toBe(false); // 重新計時
  });
});

describe("writeStatus", () => {
  it("只寫代碼與時間，沒有金鑰", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "okf-"));
    writeStatus(dir, { status: "fixed", reason: "fixed" }, 123, 123);
    const txt = fs.readFileSync(path.join(dir, "obs-live-key.json"), "utf8");
    expect(JSON.parse(txt)).toEqual({ checkedAt: 123, status: "fixed", reason: "fixed", fixedAt: 123 });
    fs.rmSync(dir, { recursive: true });
  });
});

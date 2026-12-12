import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { cached } from "@/shared/server/live-cache";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe("cached 的 maxWaitMs", () => {
  it("重抓太慢：先給上一次成功的，重抓照樣在背景跑完、存起來", async () => {
    await cached("t:slow", 10, async () => "old");
    await sleep(20); // 過期
    const t0 = Date.now();
    const r = await cached("t:slow", 10, async () => (await sleep(300), "new"), { maxWaitMs: 30 });
    expect(Date.now() - t0).toBeLessThan(200);
    expect(r?.value).toBe("old");
    await sleep(350);
    expect((await cached("t:slow", 10_000, async () => "x"))?.value).toBe("new");
  });

  it("從沒成功過、又等太久：回 null（呼叫端決定怎麼辦），背景抓完下次就有", async () => {
    const r = await cached("t:cold", 10_000, async () => (await sleep(150), "v"), { maxWaitMs: 20 });
    expect(r).toBeNull();
    await sleep(200);
    expect((await cached("t:cold", 10_000, async () => "x"))?.value).toBe("v");
  });

  it("不給 maxWaitMs：照舊等到抓完", async () => {
    const r = await cached("t:wait", 10_000, async () => (await sleep(60), "done"));
    expect(r?.value).toBe("done");
  });
});

describe("外部請求計數", () => {
  it("每次 loader 真的跑就記一筆，失敗另外記", async () => {
    const { usageSnapshot } = await import("@/shared/server/live-cache-usage");
    const today = () => Object.values(usageSnapshot()).at(-1)!;
    await cached("t:usage", 10_000, async () => "ok");
    await cached("t:usage", 10_000, async () => "快取命中不算");
    await cached("t:usage-bad", 10_000, async () => { throw new Error("429"); });
    expect(today()["t:usage"]).toEqual({ calls: 1, fails: 0 });
    expect(today()["t:usage-bad"]).toEqual({ calls: 1, fails: 1 });
  });
});

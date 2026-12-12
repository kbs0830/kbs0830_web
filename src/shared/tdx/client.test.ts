import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const ua = vi.hoisted(() => ({ value: "Mozilla/5.0 (Windows NT 10.0) Chrome/131" as string | null, outside: false }));
vi.mock("next/headers", () => ({
  headers: async () => {
    if (ua.outside) throw new Error("`headers` was called outside a request scope.");
    return new Headers(ua.value ? { "user-agent": ua.value } : {});
  },
}));
vi.mock("node:timers/promises", () => ({ setTimeout: () => Promise.resolve() })); // 重試的退讓等待不要真的等

import { _flushTdxUsage, _resetTdxForTest, tdxCached, tdxCallsLastMinute, tdxGet, TdxError } from "@/shared/tdx/client";

// TDX 用戶端：fetch 全部 mock，不連網、不用真的金鑰
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const tokenRes = () => json({ access_token: "tok", expires_in: 86400 });
const isAuth = (u: unknown) => String(u).includes("/auth/");

beforeEach(() => {
  _resetTdxForTest();
  vi.stubEnv("TDX_CLIENT_ID", "id");
  vi.stubEnv("TDX_CLIENT_SECRET", "secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("tdxGet", () => {
  it("先換 token、帶 Bearer、補上 $format=JSON；token 只換一次", async () => {
    const f = vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : json([{ a: 1 }])));
    vi.stubGlobal("fetch", f);
    expect(await tdxGet("/v2/Rail/THSR/Station")).toEqual([{ a: 1 }]);
    expect(await tdxGet("/v2/Rail/THSR/Station?%24top=1")).toEqual([{ a: 1 }]);
    const calls = f.mock.calls.map((c) => String(c[0]));
    expect(calls.filter((u) => u.includes("/auth/"))).toHaveLength(1);
    expect(calls[1]).toBe("https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/Station?%24format=JSON");
    expect(calls[2]).toContain("?%24top=1&%24format=JSON");
    const hdr = f.mock.calls[1][1]?.headers as Record<string, string>;
    expect(hdr.authorization).toBe("Bearer tok");
  });

  it("每分鐘最多 4 次，第 5 次丟 budget 且不再連外", async () => {
    const f = vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : json({})));
    vi.stubGlobal("fetch", f);
    for (let i = 0; i < 4; i++) await tdxGet("/a");
    expect(tdxCallsLastMinute()).toBe(4);
    await expect(tdxGet("/a")).rejects.toMatchObject({ code: "budget" });
    expect(f).toHaveBeenCalledTimes(5); // token 1 次＋API 4 次
  });

  it("429：記下 retry-after，期間不再打網路，直接丟 TdxError(429)", async () => {
    const f = vi.fn<typeof fetch>().mockImplementation(async (u) =>
      isAuth(u) ? tokenRes() : new Response("{}", { status: 429, headers: { "retry-after": "40" } }),
    );
    vi.stubGlobal("fetch", f);
    await expect(tdxGet("/x")).rejects.toMatchObject({ status: 429, retryAfterSec: 40, code: "rate-limited" });
    const n = f.mock.calls.length;
    await expect(tdxGet("/y")).rejects.toMatchObject({ status: 429 });
    expect(f.mock.calls.length).toBe(n);
  });

  it("5xx 會重試", async () => {
    let api = 0;
    const f = vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : ++api === 1 ? new Response("", { status: 503 }) : json({ ok: 1 })));
    vi.stubGlobal("fetch", f);
    expect(await tdxGet("/a")).toEqual({ ok: 1 });
    expect(api).toBe(2);
  });

  it("404 這類不重試、直接丟 TdxError（帶 status）", async () => {
    let api = 0;
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : (api++, json({}, 404)))));
    await expect(tdxGet("/x")).rejects.toMatchObject({ name: "TdxError", status: 404, code: "http" });
    expect(api).toBe(1);
  });

  it("沒設金鑰就丟 no-credentials，不會去打網路", async () => {
    vi.stubEnv("TDX_CLIENT_ID", "");
    const f = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", f);
    await expect(tdxGet("/x")).rejects.toBeInstanceOf(TdxError);
    await expect(tdxGet("/x")).rejects.toMatchObject({ code: "no-credentials" });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("用量紀錄", () => {
  const tmp = path.join(os.tmpdir(), `tdx-usage-test-${process.pid}`);
  beforeEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    vi.stubEnv("LOGS_DIR", tmp);
    _flushTdxUsage(); // 清掉前面測試累積的
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const read = () => JSON.parse(fs.readFileSync(path.join(tmp, "tdx-usage.json"), "utf8")) as Record<string, Record<string, { calls: number; bytes: number; status: Record<string, number>; path: string; source: string }>>;

  it("每次真的送出（token、重試）都記一筆；只記路徑、不記查詢字串與金鑰", async () => {
    let n = 0;
    const f = vi.fn<typeof fetch>().mockImplementation(async (u) => {
      if (isAuth(u)) return tokenRes();
      return ++n === 1 ? new Response("x", { status: 503 }) : json({ a: 1 });
    });
    vi.stubGlobal("fetch", f);
    await tdxGet("/v2/Rail/TRA/Station?%24filter=secret-ish");
    expect(_flushTdxUsage()).toBe(true);
    const day = Object.values(read())[0];
    const api = day["site /v2/Rail/TRA/Station"];
    expect(api.calls).toBe(2);
    expect(api.status).toEqual({ "503": 1, "200": 1 });
    expect(api.bytes).toBe(new TextEncoder().encode(JSON.stringify({ a: 1 })).length);
    expect(day["site /auth/token"].calls).toBe(1);
    const raw = fs.readFileSync(path.join(tmp, "tdx-usage.json"), "utf8");
    expect(raw).not.toMatch(/secret|"tok"|Bearer|filter/);
  });

  it("連線失敗記成 err；沒有東西時 flush 不寫檔；再 flush 會跟檔案累加", async () => {
    expect(_flushTdxUsage()).toBe(true);
    expect(fs.existsSync(path.join(tmp, "tdx-usage.json"))).toBe(false);
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : Promise.reject(new Error("down")))));
    await expect(tdxGet("/b", { tries: 1 })).rejects.toBeInstanceOf(TdxError);
    _flushTdxUsage();
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => json({})));
    await tdxGet("/b");
    _flushTdxUsage();
    expect(Object.values(read())[0]["site /b"]).toMatchObject({ calls: 2, status: { err: 1, "200": 1 } });
  });
});

describe("tdxCached：非真人不打 TDX", () => {
  const dataTmp = path.join(os.tmpdir(), `tdx-data-test-${process.pid}`);
  beforeEach(() => {
    vi.stubEnv("DATA_DIR", dataTmp);
    vi.stubEnv("LOGS_DIR", path.join(dataTmp, "logs"));
  });
  afterEach(() => fs.rmSync(dataTmp, { recursive: true, force: true }));
  const okFetch = () => vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : json({ v: 1 })));
  afterEach(() => {
    ua.value = "Mozilla/5.0 (Windows NT 10.0) Chrome/131";
    ua.outside = false;
  });

  it("爬蟲、curl、kbs0830- 腳本、沒 UA：快取沒有就 null、完全不連網", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    for (const u of ["Googlebot/2.1", "curl/8.0", "kbs0830-edge-warm (x)", null]) {
      ua.value = u;
      expect(await tdxCached("bot-a", 1000, "/x")).toBeNull();
    }
    expect(f).not.toHaveBeenCalled();
  });

  it("真人照常抓；之後爬蟲拿到現有快取（就算已過期）", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    expect((await tdxCached<{ v: number }>("bot-b", 0, "/y"))?.value).toEqual({ v: 1 }); // ttl 0＝立刻過期
    const n = f.mock.calls.length;
    ua.value = "Bingbot/2.0";
    expect((await tdxCached<{ v: number }>("bot-b", 0, "/y"))?.value).toEqual({ v: 1 });
    expect(f.mock.calls.length).toBe(n);
  });

  it("不在請求範圍（背景記錄器）當真人", async () => {
    vi.stubGlobal("fetch", okFetch());
    ua.outside = true;
    expect((await tdxCached("bot-c", 1000, "/z"))?.value).toEqual({ v: 1 });
  });
});

describe("省點數模式：7 天 TTL、磁碟快取、當月上限", () => {
  const dataTmp = path.join(os.tmpdir(), `tdx-saving-test-${process.pid}`);
  const memory = () => (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache!;
  beforeEach(() => {
    vi.stubEnv("DATA_DIR", dataTmp);
    vi.stubEnv("LOGS_DIR", path.join(dataTmp, "logs"));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T04:00:00Z"));
    memory().clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(dataTmp, { recursive: true, force: true });
  });
  const okFetch = () => vi.fn<typeof fetch>().mockImplementation(async (u) => (isAuth(u) ? tokenRes() : json({ v: 1 })));
  const apiCalls = (f: ReturnType<typeof okFetch>) => f.mock.calls.filter((c) => !isAuth(c[0])).length;

  it("省點數期間 ttl 被拉成 7 天；重啟（清記憶體）後讀磁碟、不打網路，資料時間是原本抓的時間", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    const a = await tdxCached<{ v: number }>("s1", 1000, "/s1");
    expect(apiCalls(f)).toBe(1);
    vi.setSystemTime(new Date("2026-12-22T04:00:00Z")); // 2 天後
    await tdxCached("s1", 1000, "/s1");
    memory().clear(); // 模擬重啟
    const b = await tdxCached<{ v: number }>("s1", 1000, "/s1");
    expect(apiCalls(f)).toBe(1);
    expect(b?.value).toEqual({ v: 1 });
    expect(b?.at).toBe(a?.at);
    vi.setSystemTime(new Date("2026-12-28T04:00:01Z")); // 8 天後：過期，重抓
    await tdxCached("s1", 1000, "/s1");
    expect(apiCalls(f)).toBe(2);
  });

  it("到期日後（2027-01-01）恢復呼叫端的 TTL", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    vi.setSystemTime(new Date("2026-12-31T16:00:00Z")); // 台灣 1/1
    await tdxCached("s2", 1000, "/s2");
    vi.setSystemTime(new Date("2026-12-31T16:00:00.500Z"));
    await tdxCached("s2", 1000, "/s2");
    expect(apiCalls(f)).toBe(1);
    vi.setSystemTime(new Date("2026-12-31T16:05:00Z"));
    await tdxCached("s2", 1000, "/s2");
    expect(apiCalls(f)).toBe(2);
  });

  it("當月上限：達到就不連網，給磁碟上最後一次的資料", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    await tdxCached("s3", 1000, "/s3"); // 磁碟有一份
    // 12 月上限 40 次：直接把本月紀錄灌到 40
    const file = path.join(dataTmp, "logs", "tdx-usage.json");
    _flushTdxUsage();
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    j["2026-12-19"] = { "site /x": { source: "site", path: "/x", calls: 40, bytes: 0, status: { "200": 40 } } };
    fs.writeFileSync(file, JSON.stringify(j));
    const before = f.mock.calls.length;
    vi.setSystemTime(new Date("2026-12-30T04:00:00Z")); // 過期了
    memory().clear();
    const r = await tdxCached<{ v: number }>("s3", 1000, "/s3");
    expect(f.mock.calls.length).toBe(before);
    expect(r?.value).toEqual({ v: 1 });
  });
});

describe("TDX_OFFLINE", () => {
  it("不連網、不計用量；tdxCached 沒快照回 null", async () => {
    const f = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", f);
    vi.stubEnv("TDX_OFFLINE", "1");
    vi.stubEnv("DATA_DIR", path.join(os.tmpdir(), `tdx-off-${process.pid}`));
    await expect(tdxGet("/a")).rejects.toMatchObject({ code: "budget" });
    expect(await tdxCached("off-1", 1000, "/a")).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});

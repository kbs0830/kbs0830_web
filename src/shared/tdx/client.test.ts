import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("node:timers/promises", () => ({ setTimeout: () => Promise.resolve() })); // 重試的退讓等待不要真的等

import { _resetTdxForTest, tdxCallsLastMinute, tdxGet, TdxError } from "@/shared/tdx/client";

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

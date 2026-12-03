import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

const tokenRes = () => new Response(JSON.stringify({ access_token: "tkn", expires_in: 86400 }), { status: 200 });
const okRes = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });

async function load() {
  vi.resetModules();
  return import("./client");
}

describe("tdx client", () => {
  beforeEach(() => {
    vi.stubEnv("TDX_CLIENT_ID", "id");
    vi.stubEnv("TDX_CLIENT_SECRET", "secret");
  });

  it("沒設金鑰丟 no-credentials", async () => {
    vi.stubEnv("TDX_CLIENT_ID", "");
    const { tdxGet } = await load();
    await expect(tdxGet("/x")).rejects.toMatchObject({ code: "no-credentials" });
  });

  it("token 只換一次、帶 Bearer、加 $format", async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenRes()).mockImplementation(() => Promise.resolve(okRes({ a: 1 })));
    vi.stubGlobal("fetch", f);
    const { tdxGet } = await load();
    expect(await tdxGet("/v3/Rail/TRA/TrainLiveBoard")).toEqual({ a: 1 });
    await tdxGet("/v3/y?$top=1");
    expect(f).toHaveBeenCalledTimes(3);
    expect(String(f.mock.calls[1][0])).toContain("?$format=JSON");
    expect(String(f.mock.calls[2][0])).toContain("&$format=JSON");
    expect((f.mock.calls[1][1] as RequestInit).headers).toMatchObject({ authorization: "Bearer tkn" });
  });

  it("每分鐘最多 4 次，超過 budget 且不再連外", async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenRes()).mockImplementation(() => Promise.resolve(okRes({})));
    vi.stubGlobal("fetch", f);
    const { tdxGet } = await load();
    for (let i = 0; i < 4; i++) await tdxGet("/a");
    await expect(tdxGet("/a")).rejects.toMatchObject({ code: "budget" });
    expect(f).toHaveBeenCalledTimes(5);
  });

  it("429 之後冷卻、不再連外", async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenRes()).mockResolvedValueOnce(new Response("{}", { status: 429, headers: { "retry-after": "9" } }));
    vi.stubGlobal("fetch", f);
    const { tdxGet } = await load();
    await expect(tdxGet("/a")).rejects.toMatchObject({ code: "rate-limited" });
    await expect(tdxGet("/a")).rejects.toMatchObject({ code: "rate-limited" });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("500 重試一次", async () => {
    const f = vi.fn().mockResolvedValueOnce(tokenRes()).mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(okRes({ ok: 1 }));
    vi.stubGlobal("fetch", f);
    const { tdxGet } = await load();
    expect(await tdxGet("/a")).toEqual({ ok: 1 });
  });
});

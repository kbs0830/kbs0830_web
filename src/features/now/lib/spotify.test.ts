import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// features/now/lib/spotify.ts：token 快取、429 暫停、401 清 token（2026-12-01 被 Spotify 限流之後加的）
const ORIGINAL_ENV = { ...process.env };
const tokenRes = (expiresIn = 3600) => new Response(JSON.stringify({ access_token: "tok", expires_in: expiresIn }), { status: 200 });
const urls = (m: ReturnType<typeof vi.fn>) => m.mock.calls.map((c) => String(c[0]).replace(/^https:\/\/[^/]+\//, ""));

describe("features/now/lib/spotify", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T06:00:00Z"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env = { ...ORIGINAL_ENV, SPOTIFY_CLIENT_ID: "id", SPOTIFY_CLIENT_SECRET: "secret", SPOTIFY_REFRESH_TOKEN: "refresh" };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.env = { ...ORIGINAL_ENV };
  });

  it("token 用到過期前 1 分鐘：期間內只換一次，過期後才重換", async () => {
    const f = vi.fn().mockImplementation((url: string) => Promise.resolve(url.includes("accounts") ? tokenRes() : new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", f);
    const { spotifyGet } = await import("./spotify");
    await spotifyGet("me/player/currently-playing");
    await spotifyGet("me/player/currently-playing");
    vi.setSystemTime(new Date("2026-12-01T06:58:00Z")); // 58 分：還沒到「過期前 1 分鐘」
    await spotifyGet("me/player/currently-playing");
    expect(urls(f).filter((u) => u === "api/token")).toHaveLength(1);
    vi.setSystemTime(new Date("2026-12-01T06:59:30Z"));
    await spotifyGet("me/player/currently-playing");
    expect(urls(f).filter((u) => u === "api/token")).toHaveLength(2);
  });

  it("同時好幾個請求只換一次 token", async () => {
    const f = vi.fn().mockImplementation((url: string) => Promise.resolve(url.includes("accounts") ? tokenRes() : new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", f);
    const { spotifyGet } = await import("./spotify");
    await Promise.all([spotifyGet("a"), spotifyGet("b"), spotifyGet("c")]);
    expect(urls(f).filter((u) => u === "api/token")).toHaveLength(1);
  });

  it("429 照 Retry-After 暫停：期間一個請求都不送，時間到才恢復", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(tokenRes())
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "retry-after": "120" } }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    const { spotifyGet, spotifyBlockedUntil, SpotifyBlockedError } = await import("./spotify");
    await expect(spotifyGet("me/player/recently-played")).rejects.toBeInstanceOf(SpotifyBlockedError);
    expect(spotifyBlockedUntil()).toBe(Date.parse("2026-12-01T06:02:00Z"));
    vi.setSystemTime(new Date("2026-12-01T06:01:59Z"));
    await expect(spotifyGet("me/top/artists")).rejects.toBeInstanceOf(SpotifyBlockedError);
    expect(f).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date("2026-12-01T06:02:01Z"));
    await expect(spotifyGet("me/top/artists")).resolves.toBeInstanceOf(Response);
    expect(spotifyBlockedUntil()).toBe(0);
  });

  it("換 token 時就被 429 也一樣暫停；沒給 Retry-After 停 60 秒", async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", f);
    const { spotifyToken, spotifyBlockedUntil } = await import("./spotify");
    await expect(spotifyToken()).rejects.toThrow("429");
    expect(spotifyBlockedUntil()).toBe(Date.parse("2026-12-01T06:01:00Z"));
    await expect(spotifyToken()).rejects.toThrow("暫停中");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("401（token 被撤銷）會清掉快取，下次重換", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(tokenRes())
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(tokenRes())
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    const { spotifyGet } = await import("./spotify");
    await expect(spotifyGet("me/player/currently-playing")).rejects.toThrow("401");
    await spotifyGet("me/player/currently-playing");
    expect(urls(f)).toEqual(["api/token", "v1/me/player/currently-playing", "api/token", "v1/me/player/currently-playing"]);
  });

  it("沒設定金鑰：spotifyConfigured 是 false，spotifyToken 丟錯、不打網路", async () => {
    delete process.env.SPOTIFY_REFRESH_TOKEN;
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const { spotifyConfigured, spotifyToken } = await import("./spotify");
    expect(spotifyConfigured()).toBe(false);
    await expect(spotifyToken()).rejects.toThrow("沒有設定");
    expect(f).not.toHaveBeenCalled();
  });
});

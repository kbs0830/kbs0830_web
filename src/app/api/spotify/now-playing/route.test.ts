import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// route 開頭 await connection()（不讓 build 時凍結），單元測試裡換成什麼都不做
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("server-only", () => ({}));

const ORIGINAL_ENV = { ...process.env };

function setSpotifyEnv() {
  process.env.SPOTIFY_CLIENT_ID = "client-id";
  process.env.SPOTIFY_CLIENT_SECRET = "client-secret";
  process.env.SPOTIFY_REFRESH_TOKEN = "refresh-token";
}

describe("GET /api/spotify/now-playing", () => {
  beforeEach(() => {
    vi.resetModules();
    // live-cache 的表掛在 globalThis（2026-12-06，頁面與 API route 共用一份）：resetModules 清不掉，每個測試要自己清
    delete (globalThis as { __kbsLiveCache?: unknown }).__kbsLiveCache;
    process.env = { ...ORIGINAL_ENV };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env = { ...ORIGINAL_ENV };
  });

  it("缺任一個 Spotify 環境變數就直接回傳 isPlaying:false，不打 API", async () => {
    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_SECRET;
    delete process.env.SPOTIFY_REFRESH_TOKEN;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const body = await (await GET()).json();

    expect(body).toEqual({ isPlaying: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refresh token 換不到 access token 時回傳 isPlaying:false", async () => {
    setSpotifyEnv();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 400 })));

    const { GET } = await import("./route");
    const body = await (await GET()).json();

    expect(body).toEqual({ isPlaying: false });
  });

  it("換 token 時連不上 Spotify（fetch 丟例外）也回傳 isPlaying:false，不是 500", async () => {
    setSpotifyEnv();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNRESET")));

    const { GET } = await import("./route");
    const res = await GET();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ isPlaying: false });
  });

  it("正在播放時回傳歌名、歌手、最小張的專輯圖、連結", async () => {
    setSpotifyEnv();
    const track = {
      name: "曲名",
      artists: [{ name: "歌手A" }, { name: "歌手B" }],
      album: { images: [{ url: "big.jpg" }, { url: "small.jpg" }] },
      external_urls: { spotify: "https://open.spotify.com/track/xxx" },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "token" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ is_playing: true, item: track }), { status: 200 })
      );
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const body = await (await GET()).json();

    expect(body).toEqual({
      isPlaying: true,
      title: "曲名",
      artist: "歌手A, 歌手B",
      albumArt: "small.jpg",
      url: "https://open.spotify.com/track/xxx",
    });
  });

  it("目前沒在播放時 fallback 到最近播放紀錄，isPlaying 為 false", async () => {
    setSpotifyEnv();
    const track = {
      name: "上一首",
      artists: [{ name: "歌手" }],
      album: { images: [{ url: "art.jpg" }] },
      external_urls: { spotify: "https://open.spotify.com/track/yyy" },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [{ track }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const body = await (await GET()).json();

    expect(body.isPlaying).toBe(false);
    expect(body.title).toBe("上一首");
  });

  it("呼叫 Spotify API 時網路出錯會被 catch 住，回傳 isPlaying:false 而不是丟出例外", async () => {
    setSpotifyEnv();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "token" }), { status: 200 }))
      .mockRejectedValueOnce(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const body = await (await GET()).json();

    expect(body).toEqual({ isPlaying: false });
  });

  // 2026-12-01 被 Spotify 限流（429 約 4.6 小時）之後加的伺服器端快取
  describe("伺服器端快取", () => {
    const track = {
      name: "曲名",
      artists: [{ name: "歌手" }],
      album: { images: [{ url: "art.jpg" }] },
      external_urls: { spotify: "https://open.spotify.com/track/zzz" },
    };
    const tokenRes = () => new Response(JSON.stringify({ access_token: "token", expires_in: 3600 }), { status: 200 });
    const playingRes = () => new Response(JSON.stringify({ is_playing: true, item: track }), { status: 200 });

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-01T06:00:00Z"));
      vi.spyOn(console, "warn").mockImplementation(() => {});
      setSpotifyEnv();
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("一分鐘內很多請求只問 Spotify 一次（token＋正在播放各一次）", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(tokenRes()).mockResolvedValue(playingRes());
      vi.stubGlobal("fetch", fetchMock);
      const { GET } = await import("./route");
      for (let i = 0; i < 5; i++) expect((await (await GET()).json()).title).toBe("曲名");
      expect(fetchMock).toHaveBeenCalledTimes(2);
      vi.setSystemTime(new Date("2026-12-01T06:01:01Z"));
      await GET();
      expect(fetchMock).toHaveBeenCalledTimes(3); // 過了一分鐘才再問一次，token 沿用
    });

    it("沒在播放時，最近播放 5 分鐘才問一次", async () => {
      const recentRes = () => new Response(JSON.stringify({ items: [{ track }] }), { status: 200 });
      const fetchMock = vi.fn().mockImplementation((url: string) =>
        Promise.resolve(url.includes("accounts") ? tokenRes() : url.includes("recently") ? recentRes() : new Response(null, { status: 204 })),
      );
      vi.stubGlobal("fetch", fetchMock);
      const { GET } = await import("./route");
      const recentCalls = () => fetchMock.mock.calls.filter((c) => String(c[0]).includes("recently")).length;
      expect((await (await GET()).json()).isPlaying).toBe(false);
      vi.setSystemTime(new Date("2026-12-01T06:03:00Z"));
      expect((await (await GET()).json()).title).toBe("曲名");
      expect(recentCalls()).toBe(1);
      vi.setSystemTime(new Date("2026-12-01T06:05:01Z"));
      await GET();
      expect(recentCalls()).toBe(2);
    });

    it("被限流時照樣給上一次的歌，但 isPlaying 改成 false；暫停期間不再打 Spotify", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(tokenRes())
        .mockResolvedValueOnce(playingRes())
        .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "retry-after": "3600" } }));
      vi.stubGlobal("fetch", fetchMock);
      const { GET } = await import("./route");
      const first = await GET();
      expect((await first.json()).isPlaying).toBe(true);
      expect(first.headers.get("x-spotify-paused-until")).toBeNull();
      vi.setSystemTime(new Date("2026-12-01T06:01:01Z"));
      const res = await GET();
      expect(await res.json()).toMatchObject({ isPlaying: false, title: "曲名" });
      expect(res.headers.get("x-spotify-paused-until")).toBe("2026-12-01T07:01:01.000Z");
      for (const t of ["06:02:30", "06:10:00", "06:59:00"]) {
        vi.setSystemTime(new Date(`2026-12-01T${t}Z`));
        expect(await (await GET()).json()).toMatchObject({ isPlaying: false, title: "曲名" });
      }
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
  });
});

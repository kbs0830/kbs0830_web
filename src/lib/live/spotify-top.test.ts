import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const artists = { items: [{ name: "芒果醬 Mango Jump", external_urls: { spotify: "https://open.spotify.com/artist/a" } }, { name: "沒網址", external_urls: {} }] };
const tracks = {
  items: [{ name: "再見電影院", artists: [{ name: "芒果醬 Mango Jump" }, { name: "小球" }], external_urls: { spotify: "https://open.spotify.com/track/t" } }],
};

describe("parseTop", () => {
  it("取歌手跟歌名；沒有網址的略過；多位演唱者用逗號接", async () => {
    const { parseTop } = await import("./spotify-top");
    const r = parseTop(artists, tracks);
    expect(r.artists).toEqual([{ name: "芒果醬 Mango Jump", url: "https://open.spotify.com/artist/a" }]);
    expect(r.tracks).toEqual([{ title: "再見電影院", artist: "芒果醬 Mango Jump, 小球", url: "https://open.spotify.com/track/t" }]);
  });
  it("最多取 n 筆", async () => {
    const { parseTop } = await import("./spotify-top");
    const many = { items: Array.from({ length: 9 }, (_, i) => ({ name: `a${i}`, external_urls: { spotify: `u${i}` } })) };
    expect(parseTop(many, { items: [] }, 3).artists).toHaveLength(3);
  });
  it("完全沒資料就丟錯（不要讓空資料進快取）", async () => {
    const { parseTop } = await import("./spotify-top");
    expect(() => parseTop({ items: [] }, {})).toThrow();
  });
});

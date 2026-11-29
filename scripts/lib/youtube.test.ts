import { describe, expect, it } from "vitest";
import { buildCache, durationSeconds } from "./youtube.js";

const ch = (over = {}) => ({ snippet: { title: "頻道", customUrl: "@abc" }, statistics: { subscriberCount: "123", viewCount: "4567", videoCount: "2" }, ...over });
const vid = (id: string, at: string, views: string, dur = "PT45S") => ({
  id,
  snippet: { title: `影片${id}`, publishedAt: at },
  statistics: { viewCount: views, likeCount: "5", commentCount: "1" },
  contentDetails: { duration: dur },
});

describe("youtube 快取", () => {
  it("影片長度 ISO 8601 轉秒", () => {
    expect(durationSeconds("PT45S")).toBe(45);
    expect(durationSeconds("PT1M5S")).toBe(65);
    expect(durationSeconds("PT1H2M3S")).toBe(3723);
    expect(durationSeconds("")).toBe(0);
  });

  it("影片依發布時間新到舊，數字轉成數值", () => {
    const c = buildCache(ch(), [vid("a", "2026-11-22T00:00:00Z", "10"), vid("b", "2026-11-29T00:00:00Z", "99")], null, new Date("2026-11-29T04:00:00Z"));
    expect(c.videos.map((v: { id: string }) => v.id)).toEqual(["b", "a"]);
    expect(c.videos[0]).toMatchObject({ views: 99, likes: 5, comments: 1, durationSec: 45 });
    expect(c.channel).toMatchObject({ title: "頻道", handle: "@abc", subs: 123, views: 4567 });
  });

  it("訂閱數被隱藏時是 null，不是 0", () => {
    const c = buildCache(ch({ statistics: { hiddenSubscriberCount: true, viewCount: "1", videoCount: "0" } }), [], null);
    expect(c.channel.subs).toBeNull();
  });

  it("同一天重複抓只留一筆歷史、每小時各一筆折線，舊資料不會被洗掉", () => {
    const first = buildCache(ch(), [vid("a", "2026-11-22T00:00:00Z", "10")], null, new Date("2026-11-28T04:00:00Z"));
    const second = buildCache(ch(), [vid("a", "2026-11-22T00:00:00Z", "15")], first, new Date("2026-11-29T04:00:00Z"));
    const third = buildCache(ch(), [vid("a", "2026-11-22T00:00:00Z", "18")], second, new Date("2026-11-29T05:00:00Z"));
    expect(Object.keys(third.history)).toEqual(["2026-11-28", "2026-11-29"]);
    expect(third.history["2026-11-29"].byVideo.a).toBe(18); // 當天最後一次覆蓋
    expect(third.history["2026-11-28"].byVideo.a).toBe(10);
    expect(third.hourly).toHaveLength(3);
  });

  it("超過 120 天的歷史會被清掉", () => {
    const prev = { history: { "2026-01-01": { subs: 1, views: 1, byVideo: {} } }, hourly: [] };
    const c = buildCache(ch(), [], prev as never, new Date("2026-11-29T04:00:00Z"));
    expect(c.history["2026-01-01"]).toBeUndefined();
  });
});

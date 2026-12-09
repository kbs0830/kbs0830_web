import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isYoutubeReferrer, viewDeltas, youtubeReferralsByDay, type YtVideo } from "@/features/stats/lib/youtube";

describe("YouTube 導流", () => {
  it("網頁、手機版、Android App、短網址都算 YouTube；不相干的不算", () => {
    for (const h of ["youtube.com", "m.youtube.com", "www.youtube.com", "youtu.be", "com.google.android.youtube"]) expect(isYoutubeReferrer(h)).toBe(true);
    for (const h of ["google.com", "notyoutube.com", "com.google.android.gm", "youtube.com.evil.example"]) expect(isYoutubeReferrer(h)).toBe(false);
  });

  it("每天加總 YouTube 來源，沒資料的日子補 0，日期是台灣時間", () => {
    const now = new Date("2026-11-29T04:00:00Z"); // 台灣 12:00
    const daily = {
      "2026-11-29": { referrers: { "youtube.com": 3, "m.youtube.com": 2, "google.com": 9 } },
      "2026-11-27": { referrers: { "com.google.android.youtube": 1 } },
    };
    expect(youtubeReferralsByDay(daily, 3, now)).toEqual([["2026-11-27", 1], ["2026-11-28", 0], ["2026-11-29", 5]]);
    expect(youtubeReferralsByDay(undefined, 2, now)).toEqual([["2026-11-28", 0], ["2026-11-29", 0]]);
  });

  it("影片觀看比昨天多幾次；沒有前一天紀錄或是新影片回 null", () => {
    const v = (id: string, views: number): YtVideo => ({ id, title: id, publishedAt: "", durationSec: 30, views, likes: 0, comments: 0 });
    const history = {
      "2026-11-28": { subs: 1, views: 10, byVideo: { a: 10 } },
      "2026-11-29": { subs: 1, views: 30, byVideo: { a: 25, b: 5 } },
    };
    expect(viewDeltas(history, [v("a", 25), v("b", 5)])).toEqual({ a: 15, b: null });
    expect(viewDeltas({ "2026-11-29": history["2026-11-29"] }, [v("a", 25)])).toEqual({ a: null });
  });
});

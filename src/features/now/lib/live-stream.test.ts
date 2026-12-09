import { describe, expect, it } from "vitest";
import { buildLiveJsonLd } from "./live-stream";

describe("buildLiveJsonLd", () => {
  const url = "https://kbs0830.com/radar";
  it("沒有檔案或欄位不對就不輸出", () => {
    expect(buildLiveJsonLd(null, false, url)).toBeNull();
    expect(buildLiveJsonLd({ videoId: "short", startDate: "2026-12-01T00:00:00+08:00" }, false, url)).toBeNull();
    expect(buildLiveJsonLd({ videoId: "abcdefghijk", startDate: "not a date" }, false, url)).toBeNull();
  });
  it("欄位齊全時帶 Google 要的必填欄位", () => {
    const j = buildLiveJsonLd({ videoId: "abcdefghijk", startDate: "2026-12-01T00:00:00+08:00" }, false, url)!;
    expect(j["@type"]).toBe("VideoObject");
    expect(j.embedUrl).toBe("https://www.youtube.com/embed/abcdefghijk");
    expect(j.uploadDate).toBe("2026-11-30T16:00:00.000Z");
    expect((j.publication as { isLiveBroadcast: boolean }).isLiveBroadcast).toBe(true);
    expect(j).not.toHaveProperty("endDate");
  });
  it("檔案有 endDate（直播結束）才帶 endDate", () => {
    const j = buildLiveJsonLd({ videoId: "abcdefghijk", startDate: "2026-12-01T00:00:00+08:00", endDate: "2026-12-02T00:00:00+08:00" }, true, url)!;
    expect((j.publication as { endDate?: string }).endDate).toBe("2026-12-01T16:00:00.000Z");
  });
});

import { describe, expect, it } from "vitest";
import { vitalsPage } from "@/features/stats/lib/vitals-page";

describe("vitalsPage", () => {
  it("一層、兩層照原樣；作品、文章收成 slug", () => {
    expect(vitalsPage("/")).toBe("/");
    expect(vitalsPage("/radar")).toBe("/radar");
    expect(vitalsPage("/radar/live")).toBe("/radar/live");
    expect(vitalsPage("/projects/fr24-receiver")).toBe("/projects/slug");
    expect(vitalsPage("/blog/tailwind-v4-bracket-var")).toBe("/blog/slug");
  });
  it("三層以上第三層起收成 slug（含中文標籤的編碼網址）", () => {
    expect(vitalsPage("/tools/airport-distance/tpe-nrt")).toBe("/tools/airport-distance/slug");
    expect(vitalsPage("/blog/tags/%E9%9A%B1%E7%A7%81")).toBe("/blog/tags/slug");
    expect(vitalsPage("/tools/fukuoka-weather/1")).toBe("/tools/fukuoka-weather/slug");
    expect(vitalsPage("/a/b/c/d")).toBe("/a/b/slug");
  });
});

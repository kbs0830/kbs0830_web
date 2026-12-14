import { describe, expect, it } from "vitest";
import { liveKeyTile } from "./live-key";

const NOW = Date.UTC(2026, 11, 8, 4, 0); // 台灣 12:00
const min = 60_000;

describe("liveKeyTile", () => {
  it("沒有檔案", () => expect(liveKeyTile(null, NOW, { paused: false }).value).toBe("—"));
  it("正常", () => {
    const t = liveKeyTile({ checkedAt: NOW - min, status: "ok", reason: "ok", fixedAt: null }, NOW);
    expect(t).toMatchObject({ value: "正常", tone: "ok" });
  });
  it("剛補回", () => {
    const t = liveKeyTile({ checkedAt: NOW, status: "fixed", reason: "fixed", fixedAt: NOW }, NOW);
    expect(t.value).toBe("已自動補回 12:00");
  });
  it("補回後下一輪正常，仍顯示已補回（24 小時內）", () => {
    const t = liveKeyTile({ checkedAt: NOW, status: "ok", reason: "ok", fixedAt: NOW - 60 * min }, NOW);
    expect(t.value).toBe("已自動補回 11:00");
  });
  it("異常", () => {
    const t = liveKeyTile({ checkedAt: NOW, status: "fail", reason: "obs-unreachable", fixedAt: null }, NOW);
    expect(t).toMatchObject({ value: "異常", tone: "warn" });
    expect(t.sub).toContain("連不上 OBS");
  });
  it("太久沒更新＝沒在檢查", () => {
    const t = liveKeyTile({ checkedAt: NOW - 20 * min, status: "ok", reason: "ok", fixedAt: null }, NOW, { paused: false });
    expect(t).toMatchObject({ value: "沒在檢查", tone: "warn" });
  });
  it("直播暫停中：沒在檢查、沒有檔案都不亮告警色", () => {
    const t = liveKeyTile({ checkedAt: NOW - 20 * min, status: "ok", reason: "ok", fixedAt: null }, NOW, { paused: true });
    expect(t).toMatchObject({ value: "暫停中", tone: "muted" });
    expect(t.sub).toContain("11:40");
    expect(liveKeyTile(null, NOW, { paused: true })).toMatchObject({ value: "暫停中", tone: "muted" });
  });
  it("直播暫停中但檢查還在跑：照實顯示（例：異常）", () => {
    const t = liveKeyTile({ checkedAt: NOW, status: "fail", reason: "obs-unreachable", fixedAt: null }, NOW, { paused: true });
    expect(t).toMatchObject({ value: "異常", tone: "warn" });
  });
});

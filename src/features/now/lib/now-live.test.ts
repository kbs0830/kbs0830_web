import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { countDeploys7, daysSince, isStale, radarToday } = await import("./now-live");

const NOW = Date.parse("2026-12-01T04:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86400_000).toISOString();

describe("/now 活的資料", () => {
  it("近 7 天只算成功的部署", () => {
    const deploys = [
      { start: ago(1), result: "ok" as const },
      { start: ago(2), result: "failed" as const },
      { start: ago(6), result: "ok" as const },
      { start: ago(9), result: "ok" as const },
    ];
    expect(countDeploys7(deploys, NOW)).toBe(2);
    expect(countDeploys7([], NOW)).toBeNull();
  });

  it("手寫那段超過 30 天才算過時", () => {
    expect(daysSince("2026-11-28", NOW)).toBe(3);
    expect(isStale("2026-11-01", NOW)).toBe(false);
    expect(isStale("2026-10-31", NOW)).toBe(true);
  });

  it("雷達沒設定或今天 0 架就不顯示", () => {
    expect(radarToday({ configured: false })).toBeNull();
    expect(radarToday({ configured: true, today: { unique: 0, peak: 0 } })).toBeNull();
    expect(radarToday({ configured: true, today: { unique: 12, peak: 5, airlines: [{ code: "EVA", name: "長榮航空" }] } })).toEqual({
      unique: 12,
      peak: 5,
      airline: { code: "EVA", name: "長榮航空" },
    });
  });
});

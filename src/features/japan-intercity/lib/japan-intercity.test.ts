import { describe, expect, it } from "vitest";
import { AREAS, AXIS_MAX, CHECKED, ROUTES, fastest, hm, timeText } from "@/features/japan-intercity/lib/japan-intercity";

// 資料檔的規矩（2026-12-08）：每一筆都有官方出處與查證日、時間合理、票價只在有數字時給
describe("japan-intercity 資料", () => {
  it("15～25 條、id 不重複、地區都在 AREAS", () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(15);
    expect(ROUTES.length).toBeLessThanOrEqual(25);
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    const areas = new Set(AREAS.map((a) => a.id));
    for (const r of ROUTES) expect(areas.has(r.area), r.id).toBe(true);
    for (const a of AREAS) expect(ROUTES.some((r) => r.area === a.id), a.id).toBe(true);
  });

  it("每個走法都有 https 官方出處、查證日、min ≤ max ≤ 時間軸", () => {
    for (const r of ROUTES) {
      expect(r.options.length, r.id).toBeGreaterThan(0);
      expect(r.answer).toMatch(/約/);
      for (const o of r.options) {
        expect(o.src.length, `${r.id} ${o.name}`).toBeGreaterThan(0);
        for (const s of o.src) expect(s.url).toMatch(/^https:\/\//);
        expect(o.checkedAt).toBe(CHECKED);
        expect(o.min).toBeGreaterThan(0);
        expect(o.min).toBeLessThanOrEqual(o.max);
        expect(o.max).toBeLessThanOrEqual(AXIS_MAX);
        if (o.fare) expect(o.fare.yen, `${r.id} fare`).toBeGreaterThan(0);
      }
    }
  });

  it("出處都是鐵路公司自己的網域（不放比價、轉運網站）", () => {
    const ok = /(jr-odekake\.net|jreast\.co\.jp|jrhokkaidonorikae\.com|fujikyu-railway\.jp|kintetsu\.co\.jp|odakyu\.jp|odakyu-global\.com|jrkyushu\.co\.jp)$/;
    for (const r of ROUTES) for (const o of r.options) for (const s of o.src) expect(new URL(s.url).host, s.url).toMatch(ok);
  });

  it("時間文字", () => {
    expect(hm(35)).toBe("35 分");
    expect(hm(150)).toBe("2 小時 30 分");
    expect(hm(120)).toBe("2 小時");
    expect(timeText({ min: 29, max: 29 })).toBe("約 29 分");
    expect(timeText({ min: 84, max: 97 })).toBe("約 1 小時 24 分～1 小時 37 分");
    const osakaNara = ROUTES.find((r) => r.id === "osaka-nara")!;
    expect(fastest(osakaNara)).toBe(35);
  });
});

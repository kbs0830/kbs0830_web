import { describe, expect, it } from "vitest";
import { isVitalsNav, vitalsNav } from "./vitals-nav";
import { navSummary, vitalsKey } from "./web-vitals";

describe("Web Vitals 分開第一次載入／站內換頁／bfcache（2026-12-01，新技術第五輪 A3）", () => {
  it("web-vitals v6 的 navigationType → nav", () => {
    expect(vitalsNav("soft-navigation")).toBe("soft");
    expect(vitalsNav("back-forward-cache")).toBe("bfcache");
    for (const t of ["navigate", "reload", "back-forward", "prerender", "restore", undefined]) expect(vitalsNav(t)).toBeUndefined();
    expect(isVitalsNav("soft")).toBe(true);
    expect(isVitalsNav("hard")).toBe(false);
  });

  it("key：手機 |m、站內換頁 |s、bfcache |b，可以疊在一起", () => {
    expect(vitalsKey("/", false)).toBe("/");
    expect(vitalsKey("/radar", true)).toBe("/radar|m");
    expect(vitalsKey("/radar", false, "soft")).toBe("/radar|s");
    expect(vitalsKey("/radar", true, "soft")).toBe("/radar|m|s");
    expect(vitalsKey("/radar", true, "bfcache")).toBe("/radar|m|b");
  });

  it("報表：全站同一種導覽的樣本合起來算 p75，桌機手機分開，第一次載入的不混進來", () => {
    const v = {
      "/radar": { LCP: [9999] },
      "/radar|s": { LCP: [100, 200, 300, 400], INP: [40], CLS: [0.2] },
      "/stats|s": { LCP: [3000] },
      "/radar|m|s": { INP: [250, 120] },
      "/radar|b": { LCP: [16] },
    };
    expect(navSummary(v, "soft", false)).toEqual([
      { metric: "LCP", p75: 400, n: 5, good: 4, pages: ["/radar", "/stats"] },
      { metric: "INP", p75: 40, n: 1, good: 1, pages: ["/radar"] },
      { metric: "CLS", p75: 0.2, n: 1, good: 0, pages: ["/radar"] },
    ]);
    expect(navSummary(v, "soft", true)).toEqual([{ metric: "INP", p75: 120, n: 2, good: 1, pages: ["/radar"] }]);
    expect(navSummary(v, "bfcache", false)).toEqual([{ metric: "LCP", p75: 16, n: 1, good: 1, pages: ["/radar"] }]);
    expect(navSummary({ "/": { LCP: [1] } }, "soft", false)).toBeNull();
  });
});

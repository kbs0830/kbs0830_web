import { describe, expect, it } from "vitest";
import { EARLY_BIRD_RATES, FARE_STATIONS_JA, earlyBird, fare } from "./fares";
import { STATIONS } from "./timetable";

describe("高鐵票價（日文版運賃表）", () => {
  it("12 站跟時刻表同一個站序", () => {
    expect(FARE_STATIONS_JA).toHaveLength(STATIONS.length);
    expect(FARE_STATIONS_JA[0]).toBe("南港");
    expect(FARE_STATIONS_JA[11]).toBe("左営");
  });

  it("兩兩都有三種票價、去回同價、商務 > 標準 ≥ 自由座", () => {
    for (let a = 0; a < 12; a++)
      for (let b = 0; b < 12; b++) {
        if (a === b) {
          expect(fare("standard", a, b)).toBeNull();
          continue;
        }
        const s = fare("standard", a, b)!;
        const f = fare("nonReserved", a, b)!;
        const z = fare("business", a, b)!;
        expect(s).toBe(fare("standard", b, a));
        expect(z).toBeGreaterThan(s);
        expect(s).toBeGreaterThanOrEqual(f);
      }
  });

  it("早割 65％ 跟高鐵官網早鳥票價表一致（台北發 11 站、南港／台北→左營三種折數）", () => {
    // 官網 https://www.thsrc.com.tw/ArticleContent/7039d17d-1463-4c14-ad93-4d491dedcad5（2026-12-09）
    const official65 = [25, null, 25, 100, 185, 275, 455, 530, 600, 700, 875, 965];
    official65.forEach((v, to) => {
      if (v === null) return;
      expect(earlyBird(fare("standard", 1, to)!, 0.65), `台北→${FARE_STATIONS_JA[to]}`).toBe(v);
    });
    expect(EARLY_BIRD_RATES.map((r) => earlyBird(fare("standard", 0, 11)!, r))).toEqual([990, 1220, 1375]);
    expect(EARLY_BIRD_RATES.map((r) => earlyBird(fare("standard", 1, 11)!, r))).toEqual([965, 1190, 1340]);
  });
});

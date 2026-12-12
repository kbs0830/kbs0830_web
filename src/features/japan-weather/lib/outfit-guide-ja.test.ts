import { describe, expect, it } from "vitest";
import { clothingAdvice } from "@/features/japan-weather/lib/weather";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { bandIndexJa, koromogaeJa, OUTFIT_BANDS_JA } from "./outfit-guide-ja";
import { ZH_ONLY_CHARS } from "@/shared/i18n/zh-only-chars";

describe("気温別の服装（日本語）", () => {
  it("区間の境目が clothingAdvice() と一致する（下限ちょうどは同じ区間、1度下は別の区間）", () => {
    for (const [i, b] of OUTFIT_BANDS_JA.entries()) {
      if (!Number.isFinite(b.min)) continue;
      expect(bandIndexJa(b.min)).toBe(i);
      expect(clothingAdvice(b.min)).not.toBe(clothingAdvice(b.min - 1));
      expect(bandIndexJa(b.min - 1)).toBe(i + 1);
    }
  });
  it("全区間に日本語の文があり、中国語のまま残っていない", () => {
    for (const b of OUTFIT_BANDS_JA) {
      expect(b.text).not.toMatch(/[，＋]/);
      expect(b.text).not.toMatch(ZH_ONLY_CHARS);
    }
  });
});

describe("衣替えの時期", () => {
  it("13都市とも12か月ぶん揃い、東京は5月に夏服・11月に冬物・12月にコート", () => {
    for (const c of JP_WEATHER_CITIES) expect(koromogaeJa(c.id).months).toHaveLength(12);
    const t = koromogaeJa("tokyo");
    expect([t.summer, t.autumn, t.winter, t.coat]).toEqual([5, 10, 11, 12]);
  });
  it("那覇は冬物いらず（18°C を下回る月がない）", () => {
    const n = koromogaeJa("naha");
    expect(n.winter).toBeNull();
    expect(n.coat).toBeNull();
    expect(n.coldest.month).toBe(1);
  });
});

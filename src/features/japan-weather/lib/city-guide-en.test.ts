import { describe, expect, it } from "vitest";
import { highlightsFor } from "@/features/japan-weather/lib/city-guide";
import { highlightsEn } from "@/features/japan-weather/lib/city-guide-en";
import { MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { WEATHER_CITY_IDS } from "@/shared/registry/weather-cities";

describe("每月特色的英文版", () => {
  it("每個城市、每個月的條目數量跟中文版一致", () => {
    for (const id of WEATHER_CITY_IDS) for (const m of MONTHS) expect(highlightsEn(id, m).length, `${id} ${m}`).toBe(highlightsFor(id, m).length);
  });
  it("英文條目沒有漢字或假名", () => {
    for (const id of WEATHER_CITY_IDS) for (const m of MONTHS) for (const t of highlightsEn(id, m)) expect(t, `${id} ${m}`).not.toMatch(/[぀-ヿ㐀-鿿]/);
  });
});

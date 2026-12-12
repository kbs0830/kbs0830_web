import { describe, expect, it } from "vitest";
import { needsUmbrella, umbrellaText, UMBRELLA_RAIN_PCT } from "@/features/japan-weather/lib/rain-advice";
import { parseDaily } from "@/features/japan-weather/lib/weather";

const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;

describe("帶傘提醒", () => {
  it("今天晴、明天雨：只有明天有提醒", () => {
    const days = parseDaily({
      daily: {
        time: ["2026-12-13", "2026-12-14"],
        temperature_2m_max: [13, 12],
        temperature_2m_min: [10, 9],
        weather_code: [0, 63],
        precipitation_probability_max: [5, 80],
      },
    });
    expect(days.map((d) => umbrellaText(d, "zh-Hant"))).toEqual([null, "要帶傘（降雨機率 80%）"]);
  });

  it("降雨機率剛好在門檻：等於要提醒、少 1 不提醒", () => {
    expect(needsUmbrella({ rain: UMBRELLA_RAIN_PCT, label: "多雲" })).toBe(true);
    expect(needsUmbrella({ rain: UMBRELLA_RAIN_PCT - 1, label: "多雲" })).toBe(false);
  });

  it("機率欄缺值：看天氣文字（雨、雷雨提醒；晴、雪不提醒）", () => {
    expect(needsUmbrella({ rain: null, label: "雨" })).toBe(true);
    expect(needsUmbrella({ rain: null, label: "雷雨" })).toBe(true);
    expect(needsUmbrella({ rain: null, label: "晴" })).toBe(false);
    expect(needsUmbrella({ rain: null, label: "雪" })).toBe(false);
    expect(umbrellaText({ rain: null, label: "雨" }, "zh-Hant")).toBe("要帶傘");
  });

  it("parseDaily：沒有機率欄就是 null、機率四捨五入", () => {
    const base = { time: ["2026-12-13", "2026-12-14"], temperature_2m_max: [13, 12], temperature_2m_min: [10, 9], weather_code: [0, 0] };
    expect(parseDaily({ daily: base }).map((d) => d.rain)).toEqual([null, null]);
    expect(parseDaily({ daily: { ...base, precipitation_probability_max: [49.6, null] } }).map((d) => d.rain)).toEqual([50, null]);
  });

  it("英文版沒有漢字、日文有降水確率", () => {
    const d = { rain: 70, label: "雨" };
    expect(umbrellaText(d, "en")).not.toMatch(CJK);
    expect(umbrellaText({ rain: null, label: "雨" }, "en")).not.toMatch(CJK);
    expect(umbrellaText(d, "ja")).toContain("降水確率 70%");
  });
});

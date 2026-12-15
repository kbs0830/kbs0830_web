import { describe, expect, it } from "vitest";
import { cityOfAirport, flightsToCity, jstMonth, minutesText, scheduledMinutes } from "@/features/japan-weather/lib/route-weather-links";
import { routeInfo, type RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { WEATHER_CITY_IDS } from "@/shared/registry/weather-cities";

const fake = (inbound: boolean, times: [string, string][]): RouteInfo =>
  ({ inbound, flights: times.map(([dep, arr], i) => ({ code: `XX${i}`, airline: null, src: "tdx", weekly: 7, dep, arr, days: "", codeshare: [] })) }) as unknown as RouteInfo;

describe("scheduledMinutes：表定起降時間（當地時間）換算實際飛行時間", () => {
  it("台灣→日本減 1 小時時差、日本→台灣加 1 小時；取中位數", () => {
    expect(scheduledMinutes(fake(false, [["08:00", "11:20"]]))).toBe(140); // 3h20m − 1h
    expect(scheduledMinutes(fake(true, [["12:30", "13:55"]]))).toBe(145); // 1h25m + 1h
    expect(scheduledMinutes(fake(false, [["08:00", "11:20"], ["09:00", "12:30"], ["14:00", "17:10"]]))).toBe(140);
    expect(scheduledMinutes(fake(false, [["08:00", "11:20"], ["09:00", "12:30"]]))).toBe(145);
  });
  it("跨午夜加一天；沒有班次回 null；不合理的值（> 10 小時）丟掉", () => {
    expect(scheduledMinutes(fake(false, [["23:30", "02:50"]]))).toBe(140);
    expect(scheduledMinutes(fake(false, []))).toBeNull();
    expect(scheduledMinutes(fake(false, [["08:00", "20:00"]]))).toBeNull();
  });
});

describe("天氣頁 ⇄ 航線頁對照", () => {
  it("有天氣頁的機場對到城市，地方機場回 null", () => {
    expect(cityOfAirport("FUK")).toBe("fk");
    expect(cityOfAirport("HND")).toBe("tokyo");
    expect(cityOfAirport("KMJ")).toBe("kumamoto");
    expect(cityOfAirport("TAK")).toBe("takamatsu");
    expect(cityOfAirport("AKJ")).toBeNull();
  });

  it("每個天氣城市都有從台灣飛過去的航線頁，直飛的排前面，連結的航線頁都存在", () => {
    for (const id of WEATHER_CITY_IDS) {
      for (const locale of ["zh-Hant", "en", "ja"] as const) {
        const list = flightsToCity(id, locale);
        expect(list.length, `${id} ${locale}`).toBeGreaterThan(0);
        for (const x of list) expect(routeInfo(x.slug), x.slug).not.toBeNull();
        const firstEstimate = list.findIndex((x) => !x.direct);
        if (firstEstimate >= 0) expect(list.slice(firstEstimate).every((x) => !x.direct)).toBe(true);
      }
    }
  });

  it("中英文是台灣出發、日文是日本出發（回程頁）", () => {
    expect(flightsToCity("fk", "zh-Hant").every((x) => x.slug.endsWith("-fuk"))).toBe(true);
    expect(flightsToCity("fk", "ja").every((x) => x.slug.startsWith("fuk-"))).toBe(true);
    expect(flightsToCity("kyoto", "zh-Hant")[0].label).toMatch(/→關西$/);
  });

  it("時間文字、日本月份", () => {
    expect(minutesText(140, "zh-Hant")).toBe("2 小時 20 分");
    expect(minutesText(140, "en")).toBe("2 h 20 min");
    expect(minutesText(140, "ja")).toBe("2時間20分");
    expect(jstMonth(Date.UTC(2026, 11, 31, 15, 30))).toBe(1); // 台灣 12/31 23:30＝日本 1/1 00:30
  });
});

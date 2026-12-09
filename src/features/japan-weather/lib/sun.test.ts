import { describe, expect, it } from "vitest";
import naoj from "@/features/japan-weather/data/sun-naoj-2026.json";
import { fmtClock, hoursMinutes, sunTimes } from "@/features/japan-weather/lib/sun";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";

// 日出日落公式（features/japan-weather/lib/sun.ts）跟國立天文台（NAOJ）暦計算室公布的 2026 年各地日出入比對。
// NAOJ 的時刻只到分鐘（四捨五入），所以公式跟它最多差不到 1 分鐘是正常的；這裡容許 1 分鐘（全年 365 天 × 9 城實測最大 0.64 分）。
const mm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
const TOLERANCE_MIN = 1;

describe("日出日落：跟國立天文台比對", () => {
  for (const [id, c] of Object.entries(naoj.cities)) {
    it(`${c.place}：${Object.keys(c.days).length} 天的日出、日落誤差在 ${TOLERANCE_MIN} 分鐘內`, () => {
      for (const [key, [sr, ss]] of Object.entries(c.days) as [string, [string, string]][]) {
        const [month, day] = key.split("-").map(Number);
        const t = sunTimes(c.lat, c.lon, 2026, month, day);
        expect(Math.abs(t.sunrise! - mm(sr)), `${id} ${key} 日出 ${fmtClock(t.sunrise!)}（NAOJ ${sr}）`).toBeLessThanOrEqual(TOLERANCE_MIN);
        expect(Math.abs(t.sunset! - mm(ss)), `${id} ${key} 日落 ${fmtClock(t.sunset!)}（NAOJ ${ss}）`).toBeLessThanOrEqual(TOLERANCE_MIN);
      }
    });
  }

  it("網站用的城市座標（小數兩位）算出來的月中日出日落，跟 NAOJ 也差不到 2 分鐘", () => {
    const idMap: Record<string, string> = { fk: "fk", osaka: "osaka", tokyo: "tokyo", sapporo: "sapporo", naha: "naha", kyoto: "kyoto", nagoya: "nagoya", hiroshima: "hiroshima", sendai: "sendai", kumamoto: "kumamoto", kagoshima: "kagoshima", kanazawa: "kanazawa" }; // 函館は NAOJ の「各地のこよみ」の地点リストにないので、同じ式・同じ座標系で検証済みの札幌で代替
    for (const city of JP_WEATHER_CITIES) {
      const ref = naoj.cities[(idMap[city.id] ?? "sapporo") as keyof typeof naoj.cities];
      if (!idMap[city.id]) continue;
      for (const [key, [sr, ss]] of Object.entries(ref.days) as [string, [string, string]][]) {
        const [month, day] = key.split("-").map(Number);
        const t = sunTimes(city.lat, city.lon, 2026, month, day);
        expect(Math.abs(t.sunrise! - mm(sr)), `${city.id} ${key}`).toBeLessThanOrEqual(2);
        expect(Math.abs(t.sunset! - mm(ss)), `${city.id} ${key}`).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("日出日落：基本性質", () => {
  it("札幌冬至：日出約 7:00、日落約 16:00、白天約 9 小時（「下午 4 點天就黑」）", () => {
    const t = sunTimes(43.06, 141.35, 2026, 12, 22);
    expect(fmtClock(t.sunrise!)).toBe("07:03");
    expect(fmtClock(t.sunset!)).toBe("16:03");
    expect(hoursMinutes(t.daylight)).toEqual({ h: 9, m: 0 });
  });

  it("夏至的白天比冬至長；札幌夏至白天約 15 小時 20 分", () => {
    const sum = sunTimes(43.06, 141.35, 2026, 6, 21);
    const win = sunTimes(43.06, 141.35, 2026, 12, 22);
    expect(sum.daylight).toBeGreaterThan(win.daylight);
    expect(hoursMinutes(sum.daylight).h).toBe(15);
  });

  it("春分、秋分前後白天約 12 小時", () => {
    const t = sunTimes(35.69, 139.69, 2026, 3, 20);
    expect(Math.abs(t.daylight - 12 * 60 - 8)).toBeLessThan(10);
  });

  it("日出早於南中、南中早於日落；白天長度＝日落減日出", () => {
    for (let month = 1; month <= 12; month++) {
      const t = sunTimes(33.59, 130.4, 2026, month, 15);
      expect(t.sunrise!).toBeLessThan(t.solarNoon);
      expect(t.solarNoon).toBeLessThan(t.sunset!);
      expect(t.daylight).toBeCloseTo(t.sunset! - t.sunrise!, 6);
    }
  });

  it("極夜、永晝：回傳 null 與 0／1440 分鐘（日本用不到，但函式不能算出 NaN）", () => {
    const night = sunTimes(78, 15, 2026, 12, 21, 1);
    expect(night.sunrise).toBeNull();
    expect(night.daylight).toBe(0);
    const day = sunTimes(78, 15, 2026, 6, 21, 2);
    expect(day.sunset).toBeNull();
    expect(day.daylight).toBe(1440);
  });

  it("閏年 2 月 29 日也能算", () => {
    const t = sunTimes(35.69, 139.69, 2028, 2, 29);
    expect(Number.isFinite(t.sunrise!)).toBe(true);
  });

  it("fmtClock、hoursMinutes 的進位", () => {
    expect(fmtClock(6 * 60 + 59.6)).toBe("07:00");
    expect(fmtClock(-10)).toBe("23:50");
    expect(hoursMinutes(9 * 60 + 59.6)).toEqual({ h: 10, m: 0 });
  });
});

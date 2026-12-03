import { describe, expect, it } from "vitest";
import { decodeTrainNumber, dirOfNumber, rules, SERIES, seriesKey } from "./numbers";
import { EFFECTIVE, TRAINS } from "./timetable";

// 車次規律是「對照時刻表觀察」出來的（頁面這樣寫）。這裡逐條驗證：時刻表換新後規律對不上，這些測試會失敗，要回頭改頁面文字。
describe("車次編號規律（依時刻表觀察）", () => {
  it("時刻表資料有適用日、至少 200 班", () => {
    expect(EFFECTIVE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(TRAINS.length).toBeGreaterThan(200);
  });

  it("南下全是單數、北上全是雙數（逐班）", () => {
    const r = rules();
    expect(r.southOdd.n).toBe(r.southOdd.of);
    expect(r.northEven.n).toBe(r.northEven.of);
    expect(r.southOdd.of + r.northEven.of).toBe(r.total);
  });

  it("三位數車次沒有一班標「只在特定星期行駛」；四位數幾乎全部有標（TDX 資料裡 1241、1246 是每日行駛，2026-12-03）", () => {
    const r = rules();
    expect(r.threeDigit.restricted).toBe(0);
    expect(r.fourDigit.total - r.fourDigit.restricted).toBeLessThanOrEqual(3);
    expect(r.fourDigit.restricted / r.fourDigit.total).toBeGreaterThan(0.95);
  });

  it("1xx 都是 5 站、8xx 都停滿 12 站、6xx 8–9 站", () => {
    const s = (k: string) => SERIES.find((x) => x.key === k)!;
    expect([s("1xx").minStops, s("1xx").maxStops]).toEqual([5, 5]);
    expect([s("8xx").minStops, s("8xx").maxStops]).toEqual([12, 12]);
    expect([s("6xx").minStops, s("6xx").maxStops]).toEqual([8, 9]);
  });

  it("系列分組：803→8xx、1202→12xx、5→0xx", () => {
    expect(seriesKey(803)).toBe("8xx");
    expect(seriesKey(1202)).toBe("12xx");
    expect(seriesKey(5)).toBe("0xx");
  });

  it("每班的時間沿行駛方向遞增、站序沿方向單調", () => {
    for (const t of TRAINS) {
      for (let i = 1; i < t.stops.length; i++) {
        expect(t.stops[i][1]).toBeGreaterThan(t.stops[i - 1][1]);
        expect(t.dir === "S" ? t.stops[i][0] > t.stops[i - 1][0] : t.stops[i][0] < t.stops[i - 1][0]).toBe(true);
      }
    }
  });
});

describe("decodeTrainNumber", () => {
  it("時刻表裡有的車次：回班次與系列", () => {
    const d = decodeTrainNumber("803");
    expect(d.kind).toBe("found");
    if (d.kind === "found") {
      expect(d.train.dir).toBe("S");
      expect(d.series.key).toBe("8xx");
    }
  });
  it("時刻表裡沒有的車次只判方向", () => {
    expect(decodeTrainNumber("9999")).toEqual({ kind: "unknown", dir: "S", digits: 4 });
    expect(decodeTrainNumber("8816")).toEqual({ kind: "unknown", dir: "N", digits: 4 });
  });
  it("無效輸入", () => {
    for (const s of ["", "abc", "0", "00000", "12345", "-5", "8 03"]) expect(decodeTrainNumber(s).kind).toBe("invalid");
  });
  it("dirOfNumber", () => {
    expect(dirOfNumber(1)).toBe("S");
    expect(dirOfNumber(2)).toBe("N");
  });
});

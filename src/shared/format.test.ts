import { describe, expect, it } from "vitest";
import { durationText, monthNameEn, regionName, twClock, twClockSec, twDateTime, twDay, twStamp, zoneClock, zoneParts, zoneStamp } from "@/shared/format";

describe("台灣時間格式", () => {
  const t = Date.UTC(2026, 10, 30, 14, 38, 9); // 台灣 11/30 22:38:09
  it("輸出跟註解寫的一樣", () => {
    expect(twClock(t)).toBe("22:38");
    expect(twClockSec(t)).toBe("22:38:09");
    expect(twDateTime(t)).toBe("11/30 22:38");
    expect(twStamp(t)).toBe("2026-11-30 22:38");
  });
  // Node 26（ICU 78）在「11/30 22:38」中間放 U+2009，Chrome 158 放一般空格：伺服器、瀏覽器畫的不一樣就 hydration 失敗（2026-11-30 /admin/blog）
  it("空白只能是一般空格，不能是窄空格／不換行空格", () => {
    for (const s of [twClock(t), twClockSec(t), twDateTime(t), twDay(t), twStamp(t)]) expect(s).not.toMatch(/[^\S ]/u);
  });
});

describe("regionName", () => {
  it("正常國碼轉中文", () => {
    expect(regionName("TW")).toBe("台灣");
  });
  it("格式不對不會丟錯，回原字串", () => {
    for (const bad of ["T1", "tw", "TWN", "", "<script>"]) expect(regionName(bad)).toBe(bad);
  });
});

describe("durationText（Intl.DurationFormat，沒有的話手寫退路）", () => {
  const native = new Intl.DurationFormat("zh-TW", { style: "short" });
  it.each([
    [2 * 86400 + 5 * 3600 + 59, "2 天 5 小時"],
    [2 * 86400 + 30 * 60, "2 天"],
    [3 * 3600 + 20 * 60 + 5, "3 小時 20 分鐘"],
    [3600, "1 小時"],
    [8 * 60 + 59, "8 分鐘"],
    [59, "0 分鐘"],
    [0, "0 分鐘"],
    [-5, "0 分鐘"],
    [120 * 86400 + 23 * 3600, "120 天 23 小時"],
  ])("%i 秒 → %s（兩條路一樣）", (sec, want) => {
    expect(durationText(sec, native)).toBe(want);
    expect(durationText(sec, null)).toBe(want);
  });
  it("只有一般空格（ICU 換版本時可能放 U+2009／U+00A0，伺服器跟瀏覽器會對不上）", () => {
    expect(durationText(3 * 3600 + 60)).toMatch(/^[\d 天小時分鐘]+$/u);
  });
});

// 2026-12-09 合併 5 個檔各自 new 的 DateTimeFormat：新函式要跟原本的寫法逐字一樣（含夏令時間切換、跨日、午夜）
describe("任意時區（zoneClock／zoneStamp／zoneParts）跟原本的寫法一樣", () => {
  const zones = ["UTC", "Asia/Taipei", "Asia/Tokyo", "Europe/Paris", "America/Los_Angeles", "America/New_York", "Pacific/Honolulu", "Asia/Kolkata"];
  const instants = [
    Date.UTC(2026, 0, 1, 0, 0, 0),
    Date.UTC(2026, 2, 8, 9, 59, 59), // 美國夏令時間開始前後
    Date.UTC(2026, 2, 8, 10, 0, 0),
    Date.UTC(2026, 9, 25, 0, 30, 0), // 歐洲夏令時間結束
    Date.UTC(2026, 11, 31, 15, 59, 59), // 台灣、日本跨年前一秒
    Date.UTC(2026, 11, 31, 16, 0, 0),
    Date.UTC(1999, 6, 4, 12, 34, 56),
  ];
  // 原本 AirportsView／two-city-times 的 hm
  const oldClock = (tz: string, ms: number) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);
  // 原本 timestamp.ts 的 formatIn
  const oldStamp = (d: Date, tz: string) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
  };
  // 原本 flight-time.ts 的 instantToLocal
  const oldLocal = (ms: number, tz: string) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };
  // 原本 flight-time.ts 的 offsetMinutes 用的 parts
  const oldParts = (ms: number, tz: string) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms)).filter((x) => x.type !== "literal").map((x) => [x.type, Number(x.value)]));
  for (const tz of zones)
    it(tz, () => {
      for (const t of instants) {
        expect(zoneClock(t, tz)).toBe(oldClock(tz, t));
        expect(zoneStamp(new Date(t), tz)).toBe(oldStamp(new Date(t), tz));
        expect(zoneStamp(t, tz, false)).toBe(oldLocal(t, tz));
        expect(zoneParts(t, tz)).toEqual(oldParts(t, tz));
      }
    });
  it("時區名稱不對一樣丟 RangeError", () => {
    expect(() => zoneClock(0, "Mars/Olympus")).toThrow(RangeError);
  });
});

describe("monthNameEn", () => {
  it("跟原本 BlogIndex（long）、HomeRadarTotal（short）的寫法一樣", () => {
    for (let m = 1; m <= 12; m++) {
      expect(monthNameEn(m)).toBe(new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, m - 1, 1)));
      expect(monthNameEn(m, "short")).toBe(new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(Date.UTC(2026, m - 1, 15)));
    }
  });
});

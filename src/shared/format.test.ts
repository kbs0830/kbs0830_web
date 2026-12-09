import { describe, expect, it } from "vitest";
import { durationText, regionName, twClock, twClockSec, twDateTime, twDay, twStamp } from "@/shared/format";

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

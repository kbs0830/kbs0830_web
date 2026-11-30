import { describe, expect, it } from "vitest";
import { regionName, twClock, twClockSec, twDateTime, twDay, twStamp } from "@/lib/format";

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

import { describe, expect, it } from "vitest";
import { NYH_DAYS, NYH_FAQ, NYH_SRC, NYH_SUMMARY, daysUntilHoliday, holidayPhase, taiwanYmd } from "@/features/new-year-holiday-2027/lib/new-year-holiday";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";

describe("元旦連假頁資料", () => {
  it("星期對得上：12/31 週四、1/1 週五、1/3 週日；跟 tw-jp-holidays 的 1/1～1/3 共 3 天一致", () => {
    expect(new Date(Date.UTC(2026, 11, 31)).getUTCDay()).toBe(4);
    expect(new Date(Date.UTC(2027, 0, 1)).getUTCDay()).toBe(5);
    expect(new Date(Date.UTC(2027, 0, 3)).getUTCDay()).toBe(0);
    expect(NYH_DAYS.map((d) => d.md)).toEqual(["12/31", "1/1", "1/2", "1/3", "1/4"]);
    expect(TW_LONG[2027][0]).toMatchObject({ start: "2027-01-01", end: "2027-01-03", days: 3 });
  });
  it("每項事實都附來源；來源是 https 且有發布日", () => {
    for (const s of Object.values(NYH_SRC)) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.date).toMatch(/^20\d\d-\d\d-\d\d$/);
    }
    for (const d of NYH_DAYS) for (const f of d.facts) expect(f.src.length, f.text).toBeGreaterThan(0);
  });
  it("只在媒體讀到的項目不能標官方；總結句沒有「未確認」的數字", () => {
    for (const d of NYH_DAYS) for (const f of d.facts) if (f.text.startsWith("媒體整理")) expect(f.kind).toBe("media");
    expect(NYH_SUMMARY).toContain("1/1（五）～1/3（日）共 3 天");
    expect(NYH_FAQ.length).toBeGreaterThanOrEqual(2);
    expect(NYH_FAQ.length).toBeLessThanOrEqual(2);
  });
});

describe("過期切換", () => {
  it("12/30 前是 before，12/31～1/3 是 during，1/4 起 ended", () => {
    expect(holidayPhase("2026-12-07")).toBe("before");
    expect(holidayPhase("2026-12-30")).toBe("before");
    expect(holidayPhase("2026-12-31")).toBe("during");
    expect(holidayPhase("2027-01-03")).toBe("during");
    expect(holidayPhase("2027-01-04")).toBe("ended");
    expect(holidayPhase("2027-02-01")).toBe("ended");
  });
  it("台灣日期：UTC 1/3 16:00 已經是台灣 1/4 00:00（用台灣時間不是 UTC）", () => {
    expect(taiwanYmd(Date.UTC(2027, 0, 3, 15, 59))).toBe("2027-01-03");
    expect(taiwanYmd(Date.UTC(2027, 0, 3, 16, 0))).toBe("2027-01-04");
    expect(holidayPhase(taiwanYmd(Date.UTC(2027, 0, 3, 16, 0)))).toBe("ended");
  });
  it("倒數天數：12/7 → 25 天；連假當天與之後是 0", () => {
    expect(daysUntilHoliday("2026-12-07")).toBe(25);
    expect(daysUntilHoliday("2027-01-01")).toBe(0);
    expect(daysUntilHoliday("2027-03-01")).toBe(0);
  });
});

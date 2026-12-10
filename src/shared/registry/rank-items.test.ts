import { describe, expect, it } from "vitest";
import { PAGE_ITEMS, isMonthPage, rankItems } from "@/shared/registry/site-map";

const top = (q: string, n = 5) => rankItems(PAGE_ITEMS, q, isMonthPage).slice(0, n).map((i) => i.href);

describe("rankItems（Ctrl+K 排序）", () => {
  it("「櫻花」第一位是櫻花工具，月份頁排在其他弱命中後面（仍在索引裡）", () => {
    const all = rankItems(PAGE_ITEMS, "櫻花", isMonthPage).map((i) => i.href);
    expect(all[0]).toBe("/tools/sakura");
    const firstMonth = all.findIndex((h) => h.includes("/japan-month/"));
    expect(firstMonth).toBeGreaterThan(0);
    expect(all.slice(0, firstMonth).some((h) => h.includes("/japan-month/"))).toBe(false);
    expect(all.filter((h) => h.includes("/japan-month/")).length).toBeGreaterThan(0);
    // 月份頁之後不能再出現非月份頁
    expect(all.slice(firstMonth).every((h) => h.includes("/japan-month/"))).toBe(true);
  });
  it("「JR Pass」「換匯」仍找得到正確工具", () => {
    expect(top("JR Pass")[0]).toBe("/tools/jr-pass");
    expect(top("換匯")).toContain("/tools/jpy");
  });
  it("標題命中排在只有說明命中之前", () => {
    const items = [
      { href: "/a", title: "甲", sub: "", keywords: "櫻花 說明" },
      { href: "/b", title: "櫻花地圖", sub: "" },
    ];
    expect(rankItems(items, "櫻花").map((i) => i.href)).toEqual(["/b", "/a"]);
  });
});

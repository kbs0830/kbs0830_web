import { describe, expect, it } from "vitest";
import { PAGE_ITEMS, isMonthPage, rankItems, searchPages, type JumpItem } from "@/shared/registry/site-map";
import { suggestWords, synonymVariants } from "@/shared/site/search-synonyms";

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

// 2026-12-13（S-13／S-14／S-17）：同義詞、意圖排名、空結果。Enter 開的就是 searchPages 的第一筆（QuickJump 的提示也讀同一筆）
const GUIDE: JumpItem = { href: "/tools#g-jp-trip", title: "日本旅行工具（入境、天氣、連假）", sub: "指南" };
const first = (q: string) => searchPages(PAGE_ITEMS, q, isMonthPage, GUIDE)[0]?.href;

describe("searchPages：Ctrl+K 頁面區第一筆（Enter 會開的）", () => {
  it("日本指南／福岡指南／懶人包／攻略 → 日本旅行分組", () => {
    for (const q of ["日本指南", "福岡指南", "指南", "懶人包", "福岡攻略", "日本懶人包"]) expect(first(q), q).toBe("/tools#g-jp-trip");
  });
  it("文章／部落格 → 記事（/blog）；製作物／專案 → /projects", () => {
    expect(first("文章")).toBe("/blog");
    expect(first("部落格")).toBe("/blog");
    expect(first("專案")).toBe("/projects");
    expect(first("作品")).toBe("/projects");
  });
  it("地震、連假、櫻花、垃圾、換匯 → 對應工具，不是「我的日本旅程」", () => {
    expect(first("地震")).toBe("/tools/japan-earthquake");
    expect(first("連假")).toBe("/tools/jp-holidays");
    expect(first("櫻花")).toBe("/tools/sakura");
    expect(first("換匯")).toBe("/tools/jpy");
    expect(first("垃圾")).toMatch(/garbage|trash|waste|gomi|fukuoka/);
    expect(first("垃圾")).not.toBe("/tools/my-japan");
  });
  it("同義詞：賞櫻→櫻花工具、ごみ 跟 垃圾 同一個、班號找得到航班號碼", () => {
    expect(first("賞櫻")).toBe("/tools/sakura");
    expect(first("ごみ")).toBe(first("垃圾"));
    expect(first("班號")).toBeDefined();
  });
  it("原字命中排在同義詞之前", () => {
    const items: JumpItem[] = [
      { href: "/a", title: "ごみ分類", sub: "" },
      { href: "/b", title: "垃圾車", sub: "" },
    ];
    expect(searchPages(items, "垃圾", undefined, GUIDE).map((i) => i.href)).toEqual(["/b", "/a"]);
  });
  it("不是指南意圖就不插指南入口", () => {
    expect(searchPages(PAGE_ITEMS, "指南針", isMonthPage, GUIDE).some((i) => i.href === GUIDE.href)).toBe(false);
    expect(searchPages(PAGE_ITEMS, "jr pass", isMonthPage, GUIDE)[0].href).toBe("/tools/jr-pass");
  });
});

describe("空結果的下一步", () => {
  it("亂打的字沒有結果、也沒有建議（只會有熱門工具）", () => {
    expect(searchPages(PAGE_ITEMS, "zzzqqxx", isMonthPage, GUIDE)).toEqual([]);
    expect(suggestWords("zzzqqxx")).toEqual([]);
  });
  it("同義詞建議：垃圾 → ごみ；英文頁濾掉漢字與假名", () => {
    expect(suggestWords("垃圾")).toContain("ごみ");
    expect(suggestWords("垃圾", { latinOnly: true }).every((w) => /^[\x00-\x7f]+$/.test(w))).toBe(true);
    expect(synonymVariants("日本櫻花")).toContain("日本賞櫻");
  });
});

describe("同義詞表：指南／福岡（2026-12-13，S-13）", () => {
  it("指南＝懶人包＝攻略：日本指南 → 日本懶人包、日本攻略（原字之外的說法），再加拿掉指南詞的「日本」", () => {
    const v = synonymVariants("日本指南");
    expect(v).toEqual(expect.arrayContaining(["日本懶人包", "日本攻略", "日本"]));
    expect(v).not.toContain("日本指南");
  });

  it("福岡＝Fukuoka＝ふくおか；中日換成英文時補空格，不黏成一個詞", () => {
    expect(synonymVariants("福岡天氣")).toEqual(expect.arrayContaining(["fukuoka 天氣", "ふくおか天氣"]));
    expect(synonymVariants("fukuoka")).toEqual(expect.arrayContaining(["福岡", "ふくおか"]));
  });

  it("英文頁的建議濾掉含漢字／假名的詞：「fukuoka guide」只剩純英文", () => {
    const w = suggestWords("fukuoka guide", { latinOnly: true });
    expect(w.every((s) => /^[\x00-\x7f]+$/.test(s))).toBe(true);
  });
});

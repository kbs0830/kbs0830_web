import { describe, expect, it } from "vitest";
import { skillTierOf, skills, statusHiddenOnMobile, statusLines, statusLinesEn } from "./about";

// 2026-12-02 手機 About 改版（TODO P2／P7）用到的兩個小規則
describe("about 手機版規則", () => {
  it("熟練度分組：4–5 熟練、3 會用、1–2 学習中（跟桌機圖例 ●●●●● 熟練、●●○○○ 学習中 一致）", () => {
    expect([5, 4, 3, 2, 1].map((l) => skillTierOf(l).zh)).toEqual(["熟練", "熟練", "會用", "学習中", "学習中"]);
    for (const g of skills) for (const s of g.items) expect(s.level).toBeGreaterThanOrEqual(1);
  });

  it("手機藏起來的現況行一定對得到現況卡的標籤（改了標籤要一起改，不然手機會多出重複的行）", () => {
    const keys = new Set([...statusLines, ...statusLinesEn].map((l) => l.split("　")[0]));
    for (const k of statusHiddenOnMobile) expect(keys).toContain(k);
    // 中英各藏兩行，其他照樣顯示
    expect(statusLines.filter((l) => statusHiddenOnMobile.has(l.split("　")[0]))).toHaveLength(2);
    expect(statusLinesEn.filter((l) => statusHiddenOnMobile.has(l.split("　")[0]))).toHaveLength(2);
  });
});

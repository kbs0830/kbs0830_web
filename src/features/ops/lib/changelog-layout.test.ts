import { describe, expect, it } from "vitest";
import { groupByWeek, splitDetail, type ChangelogEntry } from "@/features/ops/lib/changelog";

describe("splitDetail", () => {
  it("結尾的括號拆成補充說明", () => {
    expect(splitDetail("週報短片排程腳本（每週日 21:00，紀錄 logs/x.log）")).toEqual({
      main: "週報短片排程腳本",
      detail: "每週日 21:00，紀錄 logs/x.log",
    });
  });
  it("括號裡還有括號也配對得到", () => {
    expect(splitDetail("新頁面（含（巢狀）說明）")).toEqual({ main: "新頁面", detail: "含（巢狀）說明" });
  });
  it("括號在句中、整句都是括號、沒括號：照舊", () => {
    for (const t of ["隱私權頁（/privacy）上線了", "（只有括號）", "沒有括號", "沒配對）"]) {
      expect(splitDetail(t)).toEqual({ main: t });
    }
  });
});

describe("groupByWeek", () => {
  const e = (date: string): ChangelogEntry => ({ sha: date, date, scope: "網站", text: date });
  it("週一開始分週，標出實際有更新的第一天和最後一天", () => {
    // 2026-11-29 是週日、11-23 是週一、11-22 是週日
    const weeks = groupByWeek([e("2026-11-29"), e("2026-11-24"), e("2026-11-23"), e("2026-11-22"), e("2026-11-17")]);
    expect(weeks.map((w) => [w.from, w.to, w.items.length])).toEqual([
      ["2026-11-23", "2026-11-29", 3],
      ["2026-11-17", "2026-11-22", 2],
    ]);
  });
});

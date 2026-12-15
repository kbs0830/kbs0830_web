import { describe, expect, it } from "vitest";
import { zhOnlyChar } from "@/shared/i18n/zh-only-chars";
import { fmtCount, fmtPp, ymLabel } from "@/features/japan-stays/lib/model";
import { STAYS_TEXT } from "@/features/japan-stays/lib/text";

// 日本住宿熱度地圖的日文版（2026-12-15）：日文字串沒有繁體中文獨有的字；中文版的字、數字格式照舊

function leaves(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (typeof x === "function") {
    const f = x as (...a: unknown[]) => unknown;
    leaves(f("sample", "sample", "sample", 3, "sample"), out);
    leaves(f("2026-09", "1.2万", true, 12, null), out);
    leaves(f(true, false), out);
  } else if (x && typeof x === "object") for (const v of Object.values(x)) leaves(v, out);
  return out;
}

describe("japan-stays 日文字串", () => {
  it("沒有繁體中文獨有的字", () => {
    for (const s of leaves(STAYS_TEXT.ja)) expect(zhOnlyChar(s), s).toBeNull();
  });
  it("日文頁寫清楚是台灣旅客的資料", () => {
    expect(STAYS_TEXT.ja.nat.tw.people).toContain("台湾");
    expect(STAYS_TEXT.ja.title).toContain("台湾");
  });
});

describe("japan-stays 中文版沒有變", () => {
  it("數字、月份、百分點的寫法照舊", () => {
    expect(fmtCount(139_000)).toBe("13.9 萬");
    expect(fmtCount(2_340_000)).toBe("234 萬");
    expect(fmtCount(980)).toBe("980");
    expect(ymLabel("2026-09")).toBe("2026 年 9 月");
    expect(fmtPp(1.24)).toBe("+1.2 個百分點");
  });
  it("日文版的數字與月份", () => {
    expect(fmtCount(139_000, "ja")).toBe("13.9万");
    expect(ymLabel("2026-09", "ja")).toBe("2026年9月");
    expect(fmtPp(-1.24, "ja")).toBe("−1.2ポイント");
  });
  it("中文版字串照舊", () => {
    const t = STAYS_TEXT["zh-Hant"];
    expect(t.tip("福岡縣", "台灣人", "13.9 萬", "24.4%", "")).toBe("福岡縣：台灣人 13.9 萬 人泊，占外國旅客 24.4%");
    expect(t.rankTitleDesc("台灣人")).toBe("台灣人最愛住哪裡");
    expect(t.per100("福岡縣", "台灣人", 24, "50 萬")).toEqual({ pre: "在福岡縣住宿的外國旅客，每 100 人泊有 ", n: "24", post: " 人泊是台灣人（外國旅客共 50 萬 人泊）。" });
  });
});

import { describe, expect, it } from "vitest";
import { lookupKanji, readingText } from "@/features/kanji-jp/lib/kanji-status";

describe("查不到對照時分清同形／沒收錄", () => {
  it("貓 → 日文新字體「猫」，並給讀音", () => {
    const r = lookupKanji("貓");
    expect(r.status).toBe("pair");
    if (r.status === "pair") {
      expect(r.jp).toBe("猫");
      expect(readingText(r.entry!)).toContain("ビョウ");
      expect(readingText(r.entry!)).toContain("ねこ");
    }
    expect(lookupKanji("猫").status).toBe("pair");
  });
  it("山 → 台日同形，有音讀訓讀", () => {
    const r = lookupKanji("山");
    expect(r.status).toBe("same");
    if (r.status === "same") expect(readingText(r.entry)).toBe("サン・セン　やま");
  });
  it("不在清單的字 → 沒收錄（簡體字、非漢字）", () => {
    expect(lookupKanji("龙").status).toBe("missing");
    expect(lookupKanji("A").status).toBe("missing");
  });
  it("有對照的字沒有走到同形", () => {
    expect(lookupKanji("學").status).toBe("pair");
    expect(lookupKanji("発").status).toBe("pair");
  });
});

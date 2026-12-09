import { describe, expect, it } from "vitest";
import { COMMON_KANJI, findCommon, findPair } from "@/features/kanji-jp/lib/kanji-common";
import { TW_TO_JP } from "@/features/kanji-jp/lib/kanji-jp";

describe("常見 100 字表", () => {
  it("約 100 字、每字都有完整欄位、沒有重複", () => {
    expect(COMMON_KANJI.length).toBeGreaterThanOrEqual(95);
    expect(new Set(COMMON_KANJI.map((k) => k.tw)).size).toBe(COMMON_KANJI.length);
    for (const k of COMMON_KANJI) for (const v of Object.values(k)) expect(v, k.tw).toBeTruthy();
  });
  it("每一組都跟完整對照表（TW_TO_JP）一致", () => {
    for (const k of COMMON_KANJI) expect(TW_TO_JP.get(k.tw), k.tw).toBe(k.jp);
  });
  it("例詞裡有日文寫法那個字（例詞是日文）", () => {
    for (const k of COMMON_KANJI) expect(k.word.includes(k.jp), k.tw).toBe(true);
  });
  it("查詢：繁體、日文新字體都找得到；一樣的字回 null", () => {
    expect(findCommon("發")?.jp).toBe("発");
    expect(findCommon("発")?.tw).toBe("發");
    expect(findPair("學")).toEqual({ tw: "學", jp: "学" });
    expect(findPair("山")).toBeNull();
  });
});

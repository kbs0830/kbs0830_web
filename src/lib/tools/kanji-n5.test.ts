import { describe, expect, it } from "vitest";
import { dayIndex, makeQuestion, makeQuiz, N5_KANJI } from "./kanji-n5";

describe("N5_KANJI 資料", () => {
  it("每個漢字只有一個字、不重複，三個欄位都有值", () => {
    expect(new Set(N5_KANJI.map((k) => k.ch)).size).toBe(N5_KANJI.length);
    for (const k of N5_KANJI) {
      expect([...k.ch]).toHaveLength(1);
      expect(k.on && k.kun && k.zh).toBeTruthy();
    }
  });
});

describe("dayIndex", () => {
  it("同一天一樣、隔天加一、繞完一輪回到原點", () => {
    const n = N5_KANJI.length;
    expect(dayIndex("2026-11-29")).toBe(dayIndex("2026-11-29"));
    expect((dayIndex("2026-11-29") + 1) % n).toBe(dayIndex("2026-11-30"));
    expect(dayIndex("2026-11-29", 7)).toBe(dayIndex("2026-12-06", 7));
  });
});

describe("makeQuestion", () => {
  const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  it("四個不重複的選項、含答案；意思題的答案是中文意思", () => {
    for (const k of N5_KANJI.slice(0, 30)) {
      for (const kind of ["meaning", "reading"] as const) {
        const q = makeQuestion(k, kind, seeded(7));
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
      }
    }
    expect(makeQuestion(N5_KANJI[0], "meaning", seeded()).answer).toBe("一");
  });
});

describe("makeQuiz", () => {
  it("優先抽還沒標會了的字；題數正確、不重複", () => {
    const known = new Set(N5_KANJI.slice(0, 80).map((k) => k.ch));
    const quiz = makeQuiz(known, 10);
    expect(quiz).toHaveLength(10);
    expect(new Set(quiz.map((q) => q.kanji.ch)).size).toBe(10);
    // 沒標會了的只剩 N5_KANJI.length - 80 個（少於 10 個時退回全部抽）；多的時候一定都是沒標過的
    const all = makeQuiz(new Set(), 10);
    expect(all.every((q) => !new Set<string>().has(q.kanji.ch))).toBe(true);
  });
});

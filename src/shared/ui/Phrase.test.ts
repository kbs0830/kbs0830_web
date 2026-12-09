import { describe, expect, it } from "vitest";
import { phraseBreaks } from "./Phrase";

// 把換行點標成「｜」方便看
const mark = (t: string) => {
  const b = new Set(phraseBreaks(t));
  return [...t].map((c, i) => (b.has(i) ? "｜" : "") + c).join("");
};

describe("phraseBreaks", () => {
  it("不在詞中間斷", () => {
    const m = mark("飛行海報產生器：東京到洛杉磯的航線");
    expect(m).toContain("洛杉磯");
    expect(m).toContain("海報");
    expect(m).not.toMatch(/洛｜杉|杉｜磯/);
  });

  it("KEEP 裡的詞不拆（詞典會切成「無｜障礙」「機器｜人」）", () => {
    expect(mark("無障礙檢查")).not.toMatch(/無｜障/);
    expect(mark("訪客統計被機器人污染")).not.toMatch(/機器｜人/);
  });

  it("標點前、開括號後不給換行點", () => {
    const m = mark("選模型、接 Ollama：還有「三個」坑");
    expect(m).not.toMatch(/｜[、：」]/);
    expect(m).not.toMatch(/「｜/);
  });

  it("純英文不插（空白本來就能換行）", () => {
    expect(phraseBreaks("Hello world")).toEqual([]);
  });
});

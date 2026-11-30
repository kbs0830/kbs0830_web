import { describe, expect, it } from "vitest";
import { ruleChecks } from "./draft-check";

const ok = { title: "標題", description: "這是一段長度剛好、可以放在搜尋結果裡的描述文字，說明這篇文章在講什麼事情。", tags: ["AI"], body: "字".repeat(700) };
const levels = (d: Partial<typeof ok>) => ruleChecks({ ...ok, ...d }).map((i) => `${i.level}:${i.text.slice(0, 8)}`);

describe("ruleChecks（草稿發布前的規則檢查）", () => {
  it("正常的草稿沒有問題", () => {
    expect(ruleChecks(ok)).toEqual([]);
  });
  it("中文本名、不合法 tag、金鑰、座標是 error", () => {
    expect(ruleChecks({ ...ok, body: `${ok.body} 李秉威` }).some((i) => i.level === "error" && i.text.includes("本名"))).toBe(true);
    expect(ruleChecks({ ...ok, tags: ["Ollama"] }).some((i) => i.level === "error" && i.text.includes("Ollama"))).toBe(true);
    expect(ruleChecks({ ...ok, tags: [] }).some((i) => i.text.includes("1～3"))).toBe(true);
    expect(ruleChecks({ ...ok, body: `${ok.body} key=AIzaSyA1234567890abcdefghijklmn` }).some((i) => i.level === "error" && i.text.includes("API key"))).toBe(true);
    expect(ruleChecks({ ...ok, body: `${ok.body} 接收器在 22.5612, 120.3456` }).some((i) => i.level === "error" && i.text.includes("座標"))).toBe(true);
  });
  it("email、本機路徑、TODO、描述太短、內文太短是 warn", () => {
    expect(levels({ body: `${ok.body} a@b.com` })).toEqual(["warn:有 email："]);
    expect(ruleChecks({ ...ok, body: `${ok.body} C:\\Users\\bob\\x` }).map((i) => i.level)).toEqual(["warn"]);
    expect(ruleChecks({ ...ok, body: `${ok.body} TODO` }).map((i) => i.level)).toEqual(["warn"]);
    expect(ruleChecks({ ...ok, description: "太短" }).map((i) => i.level)).toEqual(["warn"]);
    expect(ruleChecks({ ...ok, body: "短" }).map((i) => i.level)).toEqual(["warn"]);
  });
  it("程式碼區塊不算在「內文太短」裡", () => {
    expect(ruleChecks({ ...ok, body: `短\n\`\`\`\n${"x".repeat(2000)}\n\`\`\`` }).some((i) => i.text.includes("600"))).toBe(true);
  });
});

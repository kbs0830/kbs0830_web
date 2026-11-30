import { describe, expect, it } from "vitest";
import { MAX_DOC_CHARS, buildDocPrompt, chunkDocument, parsePrivateBody } from "./doc-qa";

const para = (s: string, n: number) => s.repeat(n);

describe("chunkDocument", () => {
  it("依空行分段，每段夠長就各自一段", () => {
    const a = para("營業時間是週一到週五早上九點到下午六點。", 3);
    const b = para("退貨請在收到商品七天內提出申請並附上訂單編號。", 3);
    expect(chunkDocument(`${a}\n\n${b}`)).toEqual([a, b]);
  });
  it("過短的（標題、一行）併到下一段，最後一段太短併回上一段", () => {
    const body = para("商品出貨後約三到五個工作天送達，偏遠地區會再多一天。", 3);
    expect(chunkDocument(`運送\n\n${body}`)).toEqual([`運送\n${body}`]);
    expect(chunkDocument(`${body}\n\n謝謝`)).toEqual([`${body}\n謝謝`]);
  });
  it("太長的段落在句子結尾切開，每段不超過上限的 1.5 倍", () => {
    const long = para("這是一個很普通的句子，用來測試切段。", 40);
    const out = chunkDocument(long);
    expect(out.length).toBeGreaterThan(1);
    for (const c of out) expect([...c].length).toBeLessThanOrEqual(480);
    expect(out.join("")).toBe(long); // 切開不掉字
  });
  it("沒有任何標點的超長句也會硬切；同一份文字永遠切出同樣的段", () => {
    const blob = "字".repeat(1000);
    const out = chunkDocument(blob);
    expect(out.length).toBeGreaterThan(2);
    expect(chunkDocument(blob)).toEqual(out);
  });
  it("CRLF 換行跟 LF 切出一樣的段", () => {
    const a = para("甲乙丙丁戊己庚辛壬癸。", 8);
    const b = para("子丑寅卯辰巳午未申酉。", 8);
    expect(chunkDocument(`${a}\r\n\r\n${b}`)).toEqual(chunkDocument(`${a}\n\n${b}`));
  });
});

describe("parsePrivateBody", () => {
  const doc = "這是一份夠長的測試文件，內容隨便寫一些字，讓它超過最低字數的限制就好。再多寫一句，確保不會剛好卡在邊界上。";
  it("正常的會 trim 後通過", () => {
    expect(parsePrivateBody({ doc: `  ${doc}  `, question: " 幾點營業？ " })).toEqual({ doc, question: "幾點營業？" });
  });
  it("格式不對、太短、太長、沒問題都給看得懂的錯誤", () => {
    expect(parsePrivateBody(null)).toHaveProperty("error");
    expect(parsePrivateBody({ doc: 1, question: "x" })).toHaveProperty("error");
    expect(parsePrivateBody({ doc: "短", question: "x" })).toMatchObject({ error: expect.stringContaining("太短") });
    expect(parsePrivateBody({ doc: "字".repeat(MAX_DOC_CHARS + 1), question: "x" })).toMatchObject({ error: expect.stringContaining("太長") });
    expect(parsePrivateBody({ doc, question: "  " })).toMatchObject({ error: "請輸入問題" });
    expect(parsePrivateBody({ doc, question: "問".repeat(301) })).toMatchObject({ error: expect.stringContaining("問題太長") });
  });
});

describe("buildDocPrompt", () => {
  it("段落編號從 1 開始，問題接在最後", () => {
    expect(buildDocPrompt(["甲", "乙"], "誰？")).toBe("【文件段落】\n[1] 甲\n\n[2] 乙\n\n【問題】誰？");
  });
});

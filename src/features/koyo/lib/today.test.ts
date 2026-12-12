import { describe, expect, it } from "vitest";
import { stationById, type MD } from "@/features/koyo/lib/data";
import { autumnNormal, daysUntilMd, koyoToday, sakuraNormal, sakuraToday } from "@/features/koyo/lib/today";

// 「今天」一句話結論（2026-12-10）：今天的日期由呼叫端傳進來，這裡指定幾個代表日期驗句子。
const S = (id: string) => stationById(id)!;

describe("sakuraToday（福岡：平年 3/22 開花、3/31 滿開）", () => {
  it("12/10：離花季太遠，講平年日與還有幾天，不是「還沒開花」的細節", () => {
    const t = sakuraToday(S("fukuoka"), [12, 10], 2026);
    expect(t).toContain("今天（12/10）還不是賞櫻季");
    expect(t).toContain("3/22 開花");
    expect(t).toContain("3/31 滿開");
    expect(t).toMatch(/約 \d+ 天後/);
  });
  it("12/12 倒數（2026-12-12 訪客實測差一天）：福岡建議賞花日 3/28 ＝ 106 天、4/1 ＝ 110 天，文字附上那天的日期", () => {
    expect(sakuraToday(S("fukuoka"), [12, 12], 2026)).toContain("約 106 天後（3/28）進入建議的賞花日");
    expect(daysUntilMd([12, 12], 2026, [3, 28])).toBe(106);
    expect(daysUntilMd([12, 12], 2026, [4, 1])).toBe(110);
    expect(daysUntilMd([12, 12], 2026, [4, 1]) - daysUntilMd([12, 12], 2026, [3, 28])).toBe(4);
  });
  it("daysUntilMd：當天 0、已過算明年、閏年用真實日期", () => {
    expect(daysUntilMd([4, 1], 2027, [4, 1])).toBe(0);
    expect(daysUntilMd([4, 2], 2027, [4, 1])).toBe(365);
    expect(daysUntilMd([12, 12], 2027, [3, 28])).toBe(107); // 2028 是閏年，多一天
  });
  it("3/15：快開花，用「今天（日期）福岡的櫻花：…」", () => {
    expect(sakuraToday(S("fukuoka"), [3, 15], 2027)).toMatch(/^今天（3\/15）福岡的櫻花：還沒開花，平年再 7 天才開/);
  });
  it("4/2：滿開後 2 天，還在最好看的時候", () => {
    expect(sakuraToday(S("fukuoka"), [4, 2], 2027)).toBe("今天（4/2）福岡的櫻花：滿開後 2 天，約 8 分～滿開（估計），還在最好看的時候，約 3 天後開始落花");
  });
  it("4/20：花期剛過，直接講已經落花", () => {
    expect(sakuraToday(S("fukuoka"), [4, 20], 2027)).toContain("花期已過");
  });
  it("沒有櫻花資料的站不丟例外", () => {
    const noSakura = { ...S("fukuoka"), sakura: undefined };
    expect(sakuraToday(noSakura, [12, 10], 2026)).toContain("沒有櫻花平年日資料");
  });
});

describe("koyoToday（東京）", () => {
  it("12/10：葉子多半掉光，第二個現象放 rest", () => {
    const t = koyoToday(S("tokyo"), [12, 10]);
    expect(t.lead).toMatch(/^今天（12\/10）東京的(銀杏黃葉|楓葉紅葉)：/);
    expect(t.rest.length).toBe(1);
  });
  it("11/25：兩個現象都在，lead 是離期間最近的那個", () => {
    const t = koyoToday(S("tokyo"), [11, 25]);
    expect(t.lead).toContain("今天（11/25）東京的");
    expect(t.rest.length).toBe(1);
  });
  it("京都 11/25：銀杏離期間比較近，lead 仍然是楓葉（還沒變色），銀杏放 rest", () => {
    const t = koyoToday(S("kyoto"), [11, 25]);
    expect(t.lead).toMatch(/^今天（11\/25）京都的楓葉紅葉：離平年的紅葉日還有 \d+ 天/);
    expect(t.rest.map((r) => r.label)).toEqual(["銀杏黃葉"]);
  });
  it("楓葉很遠、只有銀杏在期間內：lead 是銀杏，rest 補一列楓葉狀態", () => {
    const kyoto = S("kyoto");
    const far = { ...kyoto, kaede: { ...kyoto.kaede!, color: [2, 20] as MD, fall: [3, 5] as MD } };
    const t = koyoToday(far, [11, 25]);
    expect(t.lead).toContain("京都的銀杏黃葉");
    expect(t.rest[0]!.label).toBe("楓葉紅葉");
  });
  it("4/5：不是紅葉季，講最近的是什麼、平年幾號開始、幾天後", () => {
    const t = koyoToday(S("tokyo"), [4, 5]);
    expect(t.lead).toContain("今天（4/5）不是東京的紅葉季");
    expect(t.lead).toMatch(/平年 \d+\/\d+ 開始，約 \d+ 天後/);
    expect(t.rest).toEqual([]);
  });
});

describe("還沒選日期時的預設答案（平年）", () => {
  it("櫻花：東京平年 3/24 開花、3/31 滿開，建議 3/28～4/4", () => {
    expect(sakuraNormal(S("tokyo"))).toContain("東京的櫻花平年 3/24 開花、3/31 滿開，建議安排 3/28～4/4");
  });
  it("紅葉：東京有銀杏跟楓葉兩列，日期跟時間軸一致", () => {
    const rows = autumnNormal(S("tokyo"));
    expect(rows.map((r) => r.label)).toEqual(["銀杏黃葉", "楓葉紅葉"]);
    expect(rows[0]!.text).toContain("平年 11/23 變黃、12/3 落葉");
    expect(rows[1]!.text).toContain("平年 11/28 變紅、12/13 落葉");
  });
  it("沒有楓葉銀杏資料的站回空陣列、沒有櫻花資料的站不丟例外", () => {
    expect(autumnNormal({ ...S("tokyo"), ichou: undefined, kaede: undefined })).toEqual([]);
    expect(sakuraNormal({ ...S("tokyo"), sakura: undefined })).toContain("沒有櫻花平年日資料");
  });
});

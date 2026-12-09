import { describe, expect, it } from "vitest";
import { bigrams, indexText, looseCovered, looseNeeded, parseQuery, runsOf } from "./tokenize";

describe("切字：漢字重疊兩字一組、英數照詞", () => {
  it("bigram：連續漢字切成重疊的兩字；1 個字沒有 bigram", () => {
    expect(bigrams("直飛航班")).toEqual(["直飛", "飛航", "航班"]);
    expect(bigrams("早鳥票")).toEqual(["早鳥", "鳥票"]);
    expect(bigrams("航班")).toEqual(["航班"]);
    expect(bigrams("航")).toEqual([]);
    expect(bigrams("")).toEqual([]);
  });

  it("2 字詞整個是一個 token（trigram 做不到的）", () => {
    expect(indexText("航班")).toBe("航班");
    expect(indexText("福岡天氣")).toBe("福岡 岡天 天氣");
  });

  it("中英混合：英數照詞切、轉小寫、全形轉半形；標點與空白是分隔", () => {
    expect(indexText("Next.js 16 的 Cache Components：速度")).toBe("next js 16 cache components 速度");
    expect(indexText("ＴＳ７ 與 TypeScript-7")).toBe("ts7 typescript 7");
    // 漢字跟英文黏在一起（沒空白）：各自成段，不跨界做 bigram
    expect(indexText("用TS7寫程式")).toBe("ts7 寫程 程式");
  });

  it("單獨一個漢字不進索引；假名、長音、韓文也算 CJK", () => {
    expect(indexText("的")).toBe("");
    expect(indexText("カフェ")).toBe("カフ フェ");
    expect(indexText("コーヒー")).toBe("コー ーヒ ヒー");
    expect(indexText("한국어")).toBe("한국 국어");
  });

  it("空字串、只有符號、只有空白", () => {
    expect(indexText("")).toBe("");
    expect(indexText("  ！？…「」  ")).toBe("");
    expect(runsOf("---")).toEqual([]);
  });

  it("Intl.Segmenter 會斷錯、這裡不靠它：『直飛航班』任何位置的 2 字詞都在索引裡", () => {
    const tokens = indexText("直飛航班").split(" ");
    for (const w of ["直飛", "飛航", "航班"]) expect(tokens).toContain(w);
  });
});

describe("查詢解析：詞組、AND、前綴、單字退路", () => {
  it("一段漢字＝一個詞組（bigram 要連續），詞跟詞 AND", () => {
    expect(parseQuery("福岡 天氣").match).toBe('"福岡" AND "天氣"');
    expect(parseQuery("直飛航班").match).toBe('"直飛 飛航 航班"');
  });

  it("最後一個英數詞加前綴（打到一半），中間的不加；1 個字元的不加", () => {
    expect(parseQuery("typesc").match).toBe('"typesc"*');
    expect(parseQuery("typescript 航班").match).toBe('"typescript" AND "航班"');
    expect(parseQuery("航班 type").match).toBe('"航班" AND "type"*');
    expect(parseQuery("a").match).toBe('"a"');
  });

  it("別名：TS7 展開成 typescript 7", () => {
    expect(parseQuery("TS7").match).toBe('"typescript" AND "7"');
    expect(parseQuery("ts7 eslint").match).toBe('"typescript" AND "7" AND "eslint"*');
  });

  it("單一漢字：match 為 null、改走 lone；有別的詞時丟掉單字", () => {
    expect(parseQuery("福")).toEqual({ match: null, loose: null, lone: ["福"], needles: ["福"] });
    expect(parseQuery("福 天氣").match).toBe('"天氣"');
    expect(parseQuery("福 天氣").lone).toEqual([]);
  });

  it("鬆散查詢：3 字以上的漢字段改成任一 bigram 命中（OR）加涵蓋門檻；沒有這種段落就是 null", () => {
    const l = parseQuery("高雄福岡航班").loose!;
    expect(l.match).toBe('("高雄" OR "雄福" OR "福岡" OR "岡航" OR "航班")');
    expect(l.runs).toEqual([["高雄", "雄福", "福岡", "岡航", "航班"]]);
    expect(parseQuery("福岡天氣預報 typesc").loose!.match).toBe('("福岡" OR "岡天" OR "天氣" OR "氣預" OR "預報") AND "typesc"*');
    for (const q of ["福岡 天氣", "航班", "typescript", "福", "", "高雄 福岡 航班"]) expect(parseQuery(q).loose, q).toBeNull();
  });

  it("涵蓋門檻：至少 2 個且至少一半；交界的 bigram（雄福、岡航）不存在也算過", () => {
    const runs = parseQuery("高雄福岡航班").loose!.runs;
    expect(looseNeeded(5)).toBe(3);
    expect(looseNeeded(2)).toBe(2);
    expect(looseCovered("高雄小港機場到福岡的航班", runs)).toBe(3);
    expect(looseCovered("高雄的美食", runs)).toBe(0);
    expect(looseCovered("福岡的航班", runs)).toBe(0); // 只有 2 個
  });

  it("上限：一段漢字最多 16 字、整句最多 16 段（防止超長查詢拖慢補查）", () => {
    const long = parseQuery("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥".repeat(3));
    expect(long.needles[0]).toHaveLength(16);
    expect(long.loose!.runs[0]).toHaveLength(15);
    const many = parseQuery(Array.from({ length: 40 }, (_, i) => `詞${String.fromCharCode(0x4e00 + i)}`).join(" "));
    expect(many.needles).toHaveLength(16);
  });

  it("空字串、只有符號：什麼都不比", () => {
    expect(parseQuery("")).toEqual({ match: null, loose: null, lone: [], needles: [] });
    expect(parseQuery(' "*()- ')).toEqual({ match: null, loose: null, lone: [], needles: [] });
  });

  it("FTS5 語法字元（引號、星號、括號、NEAR、AND）不會被當成語法", () => {
    expect(parseQuery('foo" OR "bar').match).toBe('"foo" AND "or" AND "bar"*');
    expect(parseQuery("NEAR(a b)").match).toBe('"near" AND "a" AND "b"');
  });
});

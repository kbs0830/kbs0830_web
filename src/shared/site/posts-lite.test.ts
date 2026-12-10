import { describe, expect, it } from "vitest";
import { matchPostsLite, mergeHits, type PostLite } from "./posts-lite";
import { searchTerm } from "./search-text";

const p = (h: string, t: string, k = "", d = "2026-12-01"): PostLite => ({ h, t, d, k });
const items = [
  p("/blog/a", "直飛航班怎麼查", "Data 機場", "2026-12-05"),
  p("/blog/b", "Next.js 16 的 Cache Components", "Performance 快取 部署", "2026-12-04"),
  p("/blog/c", "寄信給自己", "Ops email 通知", "2026-12-03"),
  p("/blog/d", "本地 AI 聊天", "AI Ollama", "2026-12-02"),
  p("/blog/e", "雷達今天幾架", "Data 直飛航班的統計", "2026-12-01"),
];
const hrefs = (q: string, limit = 10) => matchPostsLite(items, q, limit).map((x) => x.h);

describe("matchPostsLite（瀏覽器端即時層）", () => {
  it("漢字段＝原文有這串字；標題命中排在標籤／摘要命中前面，同分新的在前", () => {
    expect(hrefs("航班")).toEqual(["/blog/a", "/blog/e"]);
    expect(hrefs("快取")).toEqual(["/blog/b"]);
    expect(hrefs("班航")).toEqual([]);
  });
  it("多個詞是 AND；全形、大小寫照伺服器同一套正規化", () => {
    expect(hrefs("直飛 統計")).toEqual(["/blog/e"]);
    expect(hrefs("ＮＥＸＴ．ＪＳ")).toEqual(["/blog/b"]);
    expect(hrefs("next 部署")).toEqual(["/blog/b"]);
  });
  it("英數詞從詞頭比：ai 不會比到 email；打到一半也找得到（cach → cache）；漢字緊接著英文也算詞頭", () => {
    expect(hrefs("ai")).toEqual(["/blog/d"]);
    expect(hrefs("cach")).toEqual(["/blog/b"]);
    expect(matchPostsLite([p("/blog/x", "用Ollama跑模型")], "ollama", 5).map((x) => x.h)).toEqual(["/blog/x"]);
  });
  it("不打空格的整句比不到（交給伺服器的退一步查詢）、只有符號回空陣列、limit 有效", () => {
    expect(hrefs("直飛雷達航班")).toEqual([]);
    expect(hrefs("  …！ ")).toEqual([]);
    expect(hrefs("data", 1)).toHaveLength(1);
  });
});

describe("mergeHits（即時層＋全文合併）", () => {
  const x = (href: string) => ({ href });
  it("即時命中在前、伺服器結果去重後接在後面，補到 limit 為止", () => {
    expect(mergeHits([x("a"), x("b")], [x("c"), x("a"), x("d")], 10).map((i) => i.href)).toEqual(["a", "b", "c", "d"]);
    expect(mergeHits([x("a"), x("b")], [x("c"), x("d")], 3).map((i) => i.href)).toEqual(["a", "b", "c"]);
    expect(mergeHits([x("a"), x("b"), x("c")], [x("d")], 2).map((i) => i.href)).toEqual(["a", "b"]);
  });
  it("伺服器結果晚到：前面已經顯示的列位置不變（只在後面增加）", () => {
    const before = mergeHits([x("a"), x("b")], [], 6).map((i) => i.href);
    const after = mergeHits([x("a"), x("b")], [x("z"), x("b"), x("a")], 6).map((i) => i.href);
    expect(after.slice(0, before.length)).toEqual(before);
  });
});

describe("searchTerm", () => {
  it("拿掉注音輸入法組字中的符號（Gboard 注音會先把 ㄏㄤˊ 放進輸入框）跟頭尾空白", () => {
    expect(searchTerm(" 航ㄅㄢ ")).toBe("航");
    expect(searchTerm("ㄏㄤˊ")).toBe("");
    expect(searchTerm("航班 ")).toBe("航班");
    expect(searchTerm("Next.js")).toBe("Next.js");
  });
});

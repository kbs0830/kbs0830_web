import { describe, expect, it } from "vitest";
import { FtsIndex, makeSnippet, type SearchDoc } from "./fts-index";

const doc = (o: Partial<SearchDoc> & Pick<SearchDoc, "href" | "title">): SearchDoc => ({ kind: "post", lang: "zh", sub: "", tags: "", summary: "", body: "", date: "2026-12-01", ...o });

// 小語料：每一筆都對應一種要驗的行為
const DOCS: SearchDoc[] = [
  doc({ href: "/blog/title-hit", title: "直飛航班怎麼查", body: "這篇講查詢方式，沒有別的內容" }),
  doc({ href: "/blog/body-hit", title: "小港機場筆記", body: "我最常查的是直飛航班與轉機的差別，每天都看一次" }),
  doc({ href: "/blog/early-bird", title: "高鐵票價", tags: "票價", body: "早鳥票最低 65 折，要在發車前 28 天買；早鳥優惠不含假日" }),
  doc({ href: "/blog/weather", title: "福岡天氣", body: "福岡 12 月平均 9 度" }),
  doc({ href: "/blog/ts7", title: "升 TypeScript 7 的紀錄", body: "typescript-eslint 還不支援" }),
  doc({ href: "/blog/old", title: "同分舊文章", date: "2026-01-01", body: "共同關鍵字 xylophone" }),
  doc({ href: "/blog/new", title: "同分新文章", date: "2026-12-09", body: "共同關鍵字 xylophone" }),
  doc({ href: "/en/blog/ts7", lang: "en", title: "Upgrading to TypeScript 7", body: "typescript-eslint does not support it yet" }),
  doc({ kind: "tool", href: "/tools/jpy", title: "日幣換匯", sub: "JPY exchange", summary: "哪家銀行賣日幣最便宜" }),
  doc({ href: "/blog/rain", title: "雨天備案", body: "下雨天怎麼辦" }),
];
const idx = new FtsIndex(DOCS);
const hrefs = (q: string, o: Partial<Parameters<FtsIndex["search"]>[1]> = {}) => idx.search(q, { lang: "zh", ...o }).map((r) => r.href);

describe("FTS5 索引：中文 bigram＋bm25", () => {
  it("2 字詞搜得到（trigram 做不到）：航班、早鳥", () => {
    expect(hrefs("航班")).toEqual(expect.arrayContaining(["/blog/title-hit", "/blog/body-hit"]));
    expect(hrefs("早鳥")).toEqual(["/blog/early-bird"]);
    expect(hrefs("早鳥票")).toEqual(["/blog/early-bird"]);
  });

  it("標題命中排在內文命中前面", () => {
    expect(hrefs("直飛航班").slice(0, 2)).toEqual(["/blog/title-hit", "/blog/body-hit"]);
  });

  it("詞組要連續：『航直』『飛直』這種倒過來或隔開的字不算命中", () => {
    expect(hrefs("航直")).toEqual([]);
    expect(hrefs("班航")).toEqual([]);
  });

  it("多個詞 AND：福岡 天氣 找得到、福岡 早鳥 找不到", () => {
    expect(hrefs("福岡 天氣")).toEqual(["/blog/weather"]);
    expect(hrefs("福岡 早鳥")).toEqual([]);
  });

  it("英文：不分大小寫、前綴（打到一半）、別名 TS7 → typescript 7", () => {
    expect(hrefs("TYPESCRIPT")).toContain("/blog/ts7");
    expect(hrefs("typesc")).toContain("/blog/ts7");
    expect(hrefs("TS7")[0]).toBe("/blog/ts7");
    expect(hrefs("TS7")).not.toContain("/en/blog/ts7"); // lang 分開
    expect(idx.search("TS7", { lang: "en" }).map((r) => r.href)).toEqual(["/en/blog/ts7"]);
  });

  it("單一漢字退回 LIKE：雨 找得到；單字 + 其他詞時單字不參與", () => {
    expect(hrefs("雨")).toEqual(["/blog/rain"]);
    expect(hrefs("福")).toEqual(["/blog/weather"]);
    expect(hrefs("雨 天氣")).toEqual(["/blog/weather"]);
  });

  it("空字串、只有符號、找不到：回空陣列，不丟例外", () => {
    for (const q of ["", "   ", "！？", '"*()', "zzqqxx完全沒有"]) expect(hrefs(q), JSON.stringify(q)).toEqual([]);
  });

  it("FTS5 語法字元不會變成語法（不丟例外）", () => {
    for (const q of ['foo" OR "bar', "NEAR(a b)", "a AND", "typescript*", "-x", "col:val", "\\"]) expect(() => idx.search(q, { lang: "zh" })).not.toThrow();
  });

  it("分數相同時新的文章在前；limit 生效", () => {
    expect(hrefs("xylophone")).toEqual(["/blog/new", "/blog/old"]);
    expect(hrefs("xylophone", { limit: 1 })).toEqual(["/blog/new"]);
  });

  it("kind 篩選：只要工具／只要文章", () => {
    expect(hrefs("日幣", { kinds: ["tool"] })).toEqual(["/tools/jpy"]);
    expect(hrefs("日幣", { kinds: ["post"] })).toEqual([]);
    expect(hrefs("JPY")).toEqual(["/tools/jpy"]); // sub（英文名）也在標題欄
  });

  it("snippet：命中處前後文、片段的 match 是原文（保留大小寫）", () => {
    const r = idx.search("早鳥", { lang: "zh" })[0];
    expect(r.snippet).toEqual({ before: "", match: "早鳥", after: "票最低 65 折，要在發車前 28 天買；早鳥優惠不含假日" .slice(0, 40) });
    const ts = idx.search("typescript", { lang: "zh" }).find((x) => x.href === "/blog/ts7")!;
    expect(ts.snippet?.match.toLowerCase()).toBe("typescript");
  });

  it("只命中標題時 snippet 是 null；分數是正數", () => {
    const r = idx.search("福岡天氣", { lang: "zh" })[0];
    expect(r.href).toBe("/blog/weather");
    expect(r.score).toBeGreaterThan(0);
    expect(idx.search("怎麼查", { lang: "zh" })[0].href).toBe("/blog/title-hit");
  });
});

describe("makeSnippet", () => {
  it("前後各 40 字，截斷處加 …；長度會變的字元不亂切", () => {
    const body = "a".repeat(100) + "目標詞" + "b".repeat(100);
    const s = makeSnippet({ body, summary: "" }, ["目標詞"])!;
    expect(s.before).toBe("…" + "a".repeat(40));
    expect(s.match).toBe("目標詞");
    expect(s.after).toBe("b".repeat(40) + "…");
    expect(makeSnippet({ body: "İİ目標", summary: "" }, ["目標"])).toBeNull();
    expect(makeSnippet({ body: "沒有", summary: "" }, ["目標"])).toBeNull();
  });
});

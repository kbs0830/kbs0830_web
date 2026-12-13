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
  doc({ href: "/blog/loose-far", title: "小港機場筆記二", body: "高雄小港機場到福岡的航班，每天都有；票價看航空公司" }),
  doc({ href: "/blog/loose-exact", title: "高雄福岡航班總整理", body: "高雄福岡航班的時刻與票價" }),
  doc({ href: "/blog/loose-miss", title: "只有高雄", body: "高雄的美食，沒有提到別的城市" }),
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
    expect(hrefs("福")).toContain("/blog/weather");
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

describe("不打空格的查詢：詞組命中在前、不連續的 bigram AND 補在後面", () => {
  it("「高雄福岡航班」：連續命中排前面，內文是『高雄…福岡…航班』的文件補在後面，只有部分字的不收", () => {
    expect(hrefs("高雄福岡航班")).toEqual(["/blog/loose-exact", "/blog/loose-far"]);
  });

  it("詞組命中已經填滿 limit 時不補查", () => {
    expect(hrefs("高雄福岡航班", { limit: 1 })).toEqual(["/blog/loose-exact"]);
  });

  it("沒有任何詞組命中（0 筆）也會補查；中間夾字（的）也行", () => {
    expect(hrefs("高雄福岡的航班").sort()).toEqual(["/blog/loose-exact", "/blog/loose-far"]);
  });

  it("補查結果沒有整段可以反白，就反白文中找得到的最長片段（至少 2 字）", () => {
    const far = idx.search("高雄福岡航班", { lang: "zh" }).find((r) => r.href === "/blog/loose-far")!;
    expect(far.snippet?.match).toBe("高雄"); // 內文最長的連續片段：高雄（福岡、航班都是 2 字，取先找到最長的）
    expect(far.snippet?.after.startsWith("小港機場")).toBe(true);
    const exact = idx.search("高雄福岡航班", { lang: "zh" }).find((r) => r.href === "/blog/loose-exact")!;
    expect(exact.snippet?.match).toBe("高雄福岡航班"); // 詞組命中照舊整段反白
  });

  it("有空格的查詢、單字查詢不受影響", () => {
    expect(hrefs("高雄 福岡 航班")).toEqual(expect.arrayContaining(["/blog/loose-exact", "/blog/loose-far"]));
    expect(hrefs("雨")).toEqual(["/blog/rain"]);
  });
});

describe("鬆散命中照欄位加權排序（標題贏過長文內文）", () => {
  // 內文很長，「福岡」「天氣」「預報」每組字都出現很多次，但沒有任何一處連成「福岡天氣預報」（所以是補查命中、不是詞組命中）
  const long = "背景故事".repeat(600) + "福岡的天氣預報、高雄的航班。".repeat(20);
  const small = new FtsIndex([
    doc({ href: "/blog/long-body", title: "與標題無關的長文", date: "2026-12-09", body: long }),
    doc({ kind: "tool", href: "/tools/fukuoka-weather", title: "福岡天氣", sub: "Fukuoka weather", summary: "福岡現在的天氣與預報", date: "" }),
  ]);
  it("標題含「福岡天氣」的短文件，排在內文很長、每組字都出現但標題無關的文件前面（「福岡的天氣預報」不連續，走補查）", () => {
    const hits = small.search("福岡天氣預報", { lang: "zh" }).map((r) => r.href);
    expect(hits).toEqual(["/tools/fukuoka-weather", "/blog/long-body"]);
  });
});

describe("超長查詢不會拖慢", () => {
  it("80 字不打空格的漢字：在合理時間內回來（上限截斷＋片段長度上限）", () => {
    const q = "高雄福岡航班的票價與時刻表查詢指南".repeat(5);
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) idx.search(q, { lang: "zh" });
    expect((performance.now() - t0) / 20).toBeLessThan(50);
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

// 同義詞（2026-12-13，麻糬 S-13）：原字找不到或不夠 limit 筆時，才換同義詞補在後面
describe("同義詞展開：原字命中永遠排前面", () => {
  const syn = new FtsIndex([
    doc({ href: "/blog/guide-exact", title: "日本指南完整版", body: "出發前要準備的東西" }),
    doc({ href: "/blog/lazy-pack", title: "日本懶人包", body: "入境、換匯、交通一次看完" }),
    doc({ href: "/blog/strategy", title: "日本攻略筆記", body: "行程怎麼排" }),
    doc({ href: "/blog/fukuoka-en", title: "Fukuoka trip notes", body: "weather and food" }),
    doc({ href: "/blog/fuk-zh", title: "福岡美食", body: "拉麵與屋台" }),
    doc({ href: "/blog/trash", title: "垃圾分類", body: "每週二收可燃垃圾" }),
    doc({ href: "/blog/gomi", title: "ごみ出しのルール", body: "燃えるごみは火曜日" }),
    doc({ href: "/blog/unrelated", title: "完全無關", body: "高鐵與台鐵" }),
    doc({ kind: "tool", href: "/tools/jp-trip", title: "日本入境", summary: "入境日本要填的資料", date: "" }),
  ]);
  const h = (q: string, o: Partial<Parameters<FtsIndex["search"]>[1]> = {}) => syn.search(q, { lang: "zh", ...o }).map((r) => r.href);

  it("「日本指南」：原字命中（標題有指南）第一，懶人包、攻略接著，最後才是拿掉「指南」的「日本」命中（找得到相關工具）", () => {
    expect(h("日本指南")).toEqual(["/blog/guide-exact", "/blog/lazy-pack", "/blog/strategy", "/tools/jp-trip"]);
  });

  it("「日本懶人包」「日本攻略」搜得到彼此（同組互通）", () => {
    expect(h("日本懶人包")[0]).toBe("/blog/lazy-pack");
    expect(h("日本懶人包")).toContain("/blog/guide-exact");
    expect(h("日本攻略")).toEqual(expect.arrayContaining(["/blog/strategy", "/blog/guide-exact", "/blog/lazy-pack"]));
  });

  it("單獨打「懶人包」「攻略」也有結果", () => {
    expect(h("懶人包")).toEqual(expect.arrayContaining(["/blog/lazy-pack", "/blog/guide-exact", "/blog/strategy"]));
    expect(h("攻略")[0]).toBe("/blog/strategy");
  });

  it("福岡＝Fukuoka：搜英文找得到中文、搜中文也找得到英文標題（中英都不用先知道寫法）", () => {
    expect(h("fukuoka")).toEqual(["/blog/fukuoka-en", "/blog/fuk-zh"]);
    expect(h("福岡")).toEqual(["/blog/fuk-zh", "/blog/fukuoka-en"]);
  });

  it("垃圾＝ごみ：中日互通", () => {
    expect(h("垃圾")[0]).toBe("/blog/trash");
    expect(h("垃圾")).toContain("/blog/gomi");
    expect(h("ごみ")).toEqual(expect.arrayContaining(["/blog/gomi", "/blog/trash"]));
  });

  it("原字找得夠多（≥ limit）時不補同義詞：同義詞命中不會擠掉原字命中", () => {
    expect(h("日本指南", { limit: 1 })).toEqual(["/blog/guide-exact"]);
  });

  it("同義詞命中不重複、kinds 與 lang 篩選照樣有效", () => {
    const all = h("日本指南");
    expect(new Set(all).size).toBe(all.length);
    expect(h("日本指南", { kinds: ["post"] })).not.toContain("/tools/jp-trip");
    expect(syn.search("日本指南", { lang: "en" })).toEqual([]);
  });

  it("沒有同義詞、也沒有命中的亂字：空陣列（空結果的下一步由前端的 suggestWords 給）", () => {
    expect(h("zzqxjkw")).toEqual([]);
    expect(h("鱻鱻鱻鱻")).toEqual([]);
  });

  it("同義詞變體只收詞組命中：「垃圾」＋亂字不會靠部分字湊到垃圾文章", () => {
    expect(h("垃圾鱻鱻鱻")).toEqual([]);
    expect(h("ごみ鱻鱻鱻")).toEqual([]);
  });
});

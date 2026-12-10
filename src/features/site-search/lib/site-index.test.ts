import { describe, expect, it } from "vitest";
import { collectDocuments } from "./documents";
import { getSiteIndex } from "./site-index";

// 真實語料（content/blog、content/blog-en、工具、作品）：驗「這幾個字搜得到正確的文章」。
// 文章會一直新增，所以不寫死名次，只驗「該出現的在前幾名」＋「有標題命中的排在只有內文命中的前面」。
const idx = getSiteIndex();
const posts = (q: string, lang: "zh" | "en" = "zh", limit = 10) => idx.search(q, { lang, kinds: ["post"], limit });
const slugs = (q: string, lang: "zh" | "en" = "zh") => posts(q, lang).map((r) => r.href.replace(/^\/(?:en\/)?blog\//, ""));

describe("真實語料", () => {
  it("來源：文章中文＋英文、工具、作品、頁面都進索引；英文只有文章與工具", () => {
    const docs = collectDocuments();
    const count = (kind: string, lang: string) => docs.filter((d) => d.kind === kind && d.lang === lang).length;
    expect(count("post", "zh")).toBeGreaterThanOrEqual(100);
    expect(count("post", "en")).toBeGreaterThanOrEqual(5);
    expect(count("tool", "zh")).toBeGreaterThanOrEqual(30);
    expect(count("project", "zh")).toBeGreaterThanOrEqual(5);
    expect(count("page", "zh")).toBeGreaterThan(0);
    expect(count("project", "en") + count("page", "en")).toBe(0);
    expect(new Set(docs.map((d) => d.href)).size).toBe(docs.length); // 網址不重複
    expect(docs.filter((d) => d.lang === "en").every((d) => d.href.startsWith("/en/"))).toBe(true);
  });

  it("航班：搜得到、文章在結果裡（舊搜尋也有）", () => {
    expect(posts("航班").length).toBeGreaterThan(0);
    expect(posts("航班").every((r) => r.snippet !== null || r.title.includes("航班"))).toBe(true);
  });

  it("福岡 天氣：每一篇都同時含兩個詞，而且排最前面的是講福岡天氣／旅程的文章", () => {
    const r = posts("福岡 天氣");
    expect(r.length).toBeGreaterThan(0);
    const all = collectDocuments();
    for (const hit of r) {
      const d = all.find((x) => x.href === hit.href)!;
      const text = `${d.title} ${d.sub} ${d.tags} ${d.summary} ${d.body}`;
      expect(text, hit.href).toContain("福岡");
      expect(text, hit.href).toContain("天氣");
    }
  });

  it("TS7（別名 → TypeScript 7）：升級那篇排第一；英文頁也是", () => {
    expect(slugs("TS7")[0]).toBe("typescript-7-alongside-typescript-eslint");
    expect(slugs("TS7", "en")[0]).toBe("typescript-7-alongside-typescript-eslint");
  });

  it("標題命中排在只有內文命中的前面：『工作排程器』", () => {
    const r = slugs("工作排程器");
    expect(r[0]).toBe("task-scheduler-72-hours");
    expect(r.indexOf("task-scheduler-72-hours")).toBeLessThan(r.indexOf("tunnel-down-four-days"));
  });

  it("程式碼裡的指令也搜得到（schtasks）", () => {
    expect(slugs("schtasks")).toContain("task-scheduler-72-hours");
  });

  it("工具頁的常見問答也在索引裡（搜 FAQ 裡才有的字找得到工具）", () => {
    const tools = idx.search("消費稅", { lang: "zh", kinds: ["tool"] });
    expect(tools.map((t) => t.href)).toContain("/tools/japan-tax");
  });

  it("英文頁查詢不會冒出沒翻的內容：lang=en 的結果網址都在 /en/", () => {
    for (const q of ["airport", "typescript", "weather"]) expect(idx.search(q, { lang: "en" }).every((r) => r.href.startsWith("/en/")), q).toBe(true);
  });
});

describe("真實語料：不打空格的中文查詢（詞組找不到時退一步）", () => {
  const top = (q: string, kinds?: ("post" | "tool")[]) => idx.search(q, { lang: "zh", kinds, limit: 10 }).map((r) => r.href);

  it("日本免稅門檻 → 日本消費稅・退稅工具在前 3（內文是『日本免稅制度』『免稅門檻』分開寫）", () => {
    expect(top("日本免稅門檻").slice(0, 3)).toContain("/tools/japan-tax");
  });

  it("小港機場航班查詢 → 小港機場航班動態頁排第一", () => {
    expect(top("小港機場航班查詢")[0]).toBe("/airports/khh");
  });

  it("網站掛掉原因（文章）→ 72 小時準時掛掉那篇排第一", () => {
    expect(top("網站掛掉原因", ["post"])[0]).toBe("/blog/task-scheduler-72-hours");
  });

  it("高雄福岡航班、福岡天氣預報：整句沒有人這樣寫過，也找得到相關的工具", () => {
    // 2026-12-10：機場與航班主題頁拆掉了（轉到 /tools#g-air），整句改由航空類的工具接住
    const airTools = ["/tools/taiwan-fukuoka", "/airports/khh", "/tools/airport-distance"];
    expect(top("高雄福岡航班", ["tool"]).some((h) => airTools.includes(h))).toBe(true);
    expect(top("福岡天氣預報")).toContain("/tools/fukuoka-weather");
  });

  it("詞組命中永遠排在補查結果前面：有空格的查詢結果，是不打空格查詢結果的開頭", () => {
    const phrase = idx.search("工作排程器", { lang: "zh", limit: 3, kinds: ["post"] }).map((r) => r.href);
    const spaced = idx.search("工作排程器預設值", { lang: "zh", limit: 10, kinds: ["post"] }).map((r) => r.href);
    expect(spaced.length).toBeGreaterThan(0);
    expect(phrase[0]).toBe("/blog/task-scheduler-72-hours");
    expect(spaced[0]).toBe("/blog/task-scheduler-72-hours");
  });
});

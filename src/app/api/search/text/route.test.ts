import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchResponse } from "@/shared/site/search-types";

// 直接呼叫 route：connection() 要換掉（沒有 request scope），跟其他即時 GET 的測試同一招
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

describe("GET /api/search/text", () => {
  beforeEach(() => vi.resetModules());
  const get = (qs: string, ip = "1.2.3.4") => new NextRequest(`http://localhost/api/search/text?${qs}`, { headers: { "cf-connecting-ip": ip } });

  it("中文詞查得到、回傳型別齊全", async () => {
    const { GET } = await import("./route");
    const res = await GET(get("q=" + encodeURIComponent("工作排程器") + "&kind=post&limit=3"));
    expect(res.status).toBe(200);
    // 可以給 Cloudflare 邊緣存（回應只跟網址有關），瀏覽器只存 60 秒
    expect(res.headers.get("cache-control")).toBe("public, max-age=60, s-maxage=86400");
    const body = (await res.json()) as SearchResponse;
    expect(body.q).toBe("工作排程器");
    expect(body.results.length).toBeGreaterThan(0);
    expect(body.results.length).toBeLessThanOrEqual(3);
    expect(body.results[0]).toMatchObject({ kind: "post", lang: "zh", href: "/blog/task-scheduler-72-hours" });
    expect(Object.keys(body.results[0]).sort()).toEqual(["href", "kind", "lang", "score", "snippet", "sub", "title"]);
    expect(typeof body.tookMs).toBe("number");
  });

  it("沒有 q、只有空白：回空陣列（不是錯誤）；超長的字被截到 80 字", async () => {
    const { GET } = await import("./route");
    expect(((await (await GET(get(""))).json()) as SearchResponse).results).toEqual([]);
    expect(((await (await GET(get("q=%20%20"))).json()) as SearchResponse).results).toEqual([]);
    const long = (await (await GET(get("q=" + "a".repeat(500)))).json()) as SearchResponse;
    expect(long.q).toHaveLength(80);
  });

  it("limit 夾在 1～20、亂寫的 kind 被忽略", async () => {
    const { GET } = await import("./route");
    const many = (await (await GET(get("q=typescript&limit=999"))).json()) as SearchResponse;
    expect(many.results.length).toBeLessThanOrEqual(20);
    const bad = (await (await GET(get("q=typescript&limit=abc&kind=evil,post"))).json()) as SearchResponse;
    expect(bad.results.length).toBeGreaterThan(0);
    expect(bad.results.every((r) => r.kind === "post")).toBe(true);
  });

  it("locale=en：有英文版的在前（lang=en），中文文章接在後面（lang=zh）；中文頁沒有 en", async () => {
    const { GET } = await import("./route");
    const en = (await (await GET(get("q=typescript&kind=post&locale=en"))).json()) as SearchResponse;
    const langs = en.results.map((r) => r.lang);
    expect(langs[0]).toBe("en");
    expect(langs.indexOf("zh") === -1 || langs.lastIndexOf("en") < langs.indexOf("zh")).toBe(true);
    // 有英文版的文章，中文版也在 zh 那一組（英文頁的 Ctrl+K 會顯示「同一篇的中文版」）
    const tw = (await (await GET(get("q=tailwind&kind=post&locale=en"))).json()) as SearchResponse;
    expect(tw.results.filter((r) => r.lang === "en").map((r) => r.href)).toContain("/en/blog/tailwind-v4-bracket-var");
    expect(tw.results.filter((r) => r.lang === "zh").map((r) => r.href)).toContain("/blog/tailwind-v4-bracket-var");
    const zh = (await (await GET(get("q=typescript&kind=post"))).json()) as SearchResponse;
    expect(zh.results.every((r) => r.lang === "zh")).toBe(true);
  });

  it("每個 IP 每分鐘 150 次（前端每打一個字送一次），超過回 429；別的 IP 不受影響", async () => {
    const { GET } = await import("./route");
    const codes: number[] = [];
    for (let i = 0; i < 152; i++) codes.push((await GET(get("q=typescript", "9.9.9.9"))).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
    // 429 不能被邊緣快取（不然所有人都拿到 429）
    expect((await GET(get("q=typescript", "9.9.9.9"))).headers.get("cache-control")).toBe("no-store");
    expect((await GET(get("q=typescript", "8.8.8.8"))).status).toBe(200);
  });

  it("查詢出錯回 500＋no-store（邊緣不能存錯誤）", async () => {
    vi.doMock("@/features/site-search/lib/site-index", () => ({
      getSiteIndex: () => {
        throw new Error("boom");
      },
    }));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await import("./route");
    const res = await GET(get("q=typescript", "7.7.7.7"));
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("no-store");
    err.mockRestore();
    vi.doUnmock("@/features/site-search/lib/site-index");
  });
});

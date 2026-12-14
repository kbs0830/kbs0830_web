import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AffiliateLink from "@/shared/tool-kit/AffiliateLink";
import { KLOOK, klookUrl } from "@/shared/site/klook";

const TEST_URL = "https://example.test/klook?aid=1&x=2";
const render = (url: string | null | undefined, locale?: "zh-Hant" | "en") => renderToStaticMarkup(AffiliateLink({ url, track: "klook-test", locale, children: "全國 JR Pass 7 日" }));

describe("設定檔", () => {
  it("已填入站長的聯盟連結：都是 https、帶站長的 aid；只有沒有對應商品的（sapporo-furano）留空", () => {
    const all = [...Object.values(KLOOK.jrPass), ...Object.values(KLOOK.fukuoka), KLOOK.esim, ...Object.values(KLOOK.attractions)];
    expect(all.length).toBe(20);
    const filled = all.filter((v) => v !== "");
    expect(filled.length).toBe(19);
    for (const v of filled) {
      expect(klookUrl(v)).toBe(v);
      expect(v).toMatch(/^https:\/\/affiliate\.klook\.com\/redirect\?aid=\d+&aff_adid=\d+&k_site=/);
    }
    expect(KLOOK.jrPass["sapporo-furano"]).toBe("");
    // 九州全域與北九州是同一個商品頁（兩種版本）：故意同一條
    expect(KLOOK.jrPass["kyushu-all"]).toBe(KLOOK.jrPass["kyushu-north"]);
  });
  it("klookUrl 只收 https://", () => {
    expect(klookUrl(TEST_URL)).toBe(TEST_URL);
    expect(klookUrl("  https://example.test/a  ")).toBe("https://example.test/a");
    for (const bad of ["", "  ", undefined, null, "http://example.test", "klook.com/a", "javascript:alert(1)", "https://a b"]) expect(klookUrl(bad)).toBeNull();
  });
});

describe("AffiliateLink 元件", () => {
  it("空值 → 整個不渲染（不留空區塊）", () => {
    expect(render("")).toBe("");
    expect(render(undefined)).toBe("");
    expect(render("not-a-url")).toBe("");
  });
  it("有連結 → 新分頁、rel 含 sponsored nofollow noopener、旁邊標「聯盟連結」", () => {
    const html = render(TEST_URL);
    expect(html).toContain(`href="https://example.test/klook?aid=1&amp;x=2"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="sponsored nofollow noopener"');
    expect(html).toContain("全國 JR Pass 7 日");
    expect(html).toContain("可以在 Klook 買");
    expect(html).toContain("聯盟連結");
    expect(html).toContain('data-track="klook-test"');
    expect(html).not.toMatch(/<img|<script|<button/);
  });
  it("英文版標「Affiliate link」、看得到的字沒有漢字", () => {
    const html = renderToStaticMarkup(AffiliateLink({ url: TEST_URL, track: "klook-test", locale: "en", children: "Japan eSIM" }));
    expect(html).toContain("Buy on Klook");
    expect(html).toContain("Affiliate link");
    expect(html.replace(/<[^>]+>/g, "")).not.toMatch(/[\u3400-\u9fff]/);
  });
});

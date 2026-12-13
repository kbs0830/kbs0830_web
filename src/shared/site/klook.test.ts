import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AffiliateLink from "@/shared/tool-kit/AffiliateLink";
import { KLOOK, klookUrl } from "@/shared/site/klook";

const TEST_URL = "https://example.test/klook?aid=1&x=2";
const render = (url: string | null | undefined, locale?: "zh-Hant" | "en") => renderToStaticMarkup(AffiliateLink({ url, track: "klook-test", locale, children: "可以在 Klook 買" }));

describe("設定檔", () => {
  it("提交時全部保持空值（站長在 Klook 後台產生連結後才填；測試連結只放測試裡）", () => {
    const all = [...Object.values(KLOOK.jrPass), ...Object.values(KLOOK.fukuoka), KLOOK.esim, ...Object.values(KLOOK.attractions)];
    expect(all.length).toBeGreaterThan(10);
    expect(all.filter((v) => v !== "")).toEqual([]);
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
    expect(html).toContain("可以在 Klook 買");
    expect(html).toContain("聯盟連結");
    expect(html).toContain('data-track="klook-test"');
    expect(html).not.toMatch(/<img|<script|<button/);
  });
  it("英文版標「Affiliate link」、看得到的字沒有漢字", () => {
    const html = renderToStaticMarkup(AffiliateLink({ url: TEST_URL, track: "klook-test", locale: "en", children: "Get an eSIM before you fly" }));
    expect(html).toContain("Affiliate link");
    expect(html.replace(/<[^>]+>/g, "")).not.toMatch(/[\u3400-\u9fff]/);
  });
});

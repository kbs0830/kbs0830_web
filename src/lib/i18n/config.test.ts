import { describe, expect, it } from "vitest";
import type { Route } from "next";
import { chinesePath, englishPath, hasEnglish, localeHref, localeOf } from "./config";
import { languageAlternates, ogLocale, sitemapLanguages } from "./seo";
import { UI } from "./ui";

// 雙語版的網址規則（2026-12-01，待辦 A4）：中文沒有前綴、英文 /en；只有翻好的頁面有英文版
describe("網址轉換", () => {
  it("中文 → 英文：首頁是 /en，沒有英文版的回 null", () => {
    expect(englishPath("/")).toBe("/en");
    expect(englishPath("/tools")).toBeNull();
    // 部落格：列表頁有英文版，文章只有 EN_POSTS 列的幾篇有（細節在 lib/content/blog-en.test.ts）
    expect(englishPath("/blog")).toBe("/en/blog");
    expect(englishPath("/blog/no-such-post")).toBeNull();
    expect(hasEnglish("/radar/cards")).toBe(false); // 站長用的圖卡工具（noindex、圖是中文社群圖卡）不做英文
    expect(hasEnglish("/ask/private")).toBe(false);
    // 第三階段（2026-12-01）：/now、/uses、/developers、/colophon
    expect(englishPath("/now")).toBe("/en/now");
    expect(englishPath("/colophon")).toBe("/en/colophon");
    expect(englishPath("/status")).toBe("/en/status");
    expect(hasEnglish("/uses/extra")).toBe(false);
    expect(englishPath("/resume")).toBe("/en/resume");
    expect(englishPath("/projects/kbs0830-web")).toBe("/en/projects/kbs0830-web");
    expect(hasEnglish("/projects")).toBe(false);
    expect(hasEnglish("/projects/a/b")).toBe(false);
  });

  it("英文 → 中文：拿掉 /en，/en 本身回首頁；/english 這種不是英文頁", () => {
    expect(chinesePath("/en")).toBe("/");
    expect(chinesePath("/en/resume")).toBe("/resume");
    expect(localeOf("/en")).toBe("en");
    expect(localeOf("/en/projects/x")).toBe("en");
    expect(localeOf("/english")).toBe("zh-Hant");
    expect(localeOf("/")).toBe("zh-Hant");
  });

  it("localeHref：英文頁裡有英文版才連英文版，錨點保留", () => {
    expect(localeHref("en", "/" as Route)).toBe("/en");
    expect(localeHref("en", "/#about" as Route)).toBe("/en#about");
    expect(localeHref("en", "/tools" as Route)).toBe("/tools");
    expect(localeHref("en", "/blog" as Route)).toBe("/en/blog");
    expect(localeHref("zh-Hant", "/" as Route)).toBe("/");
  });
});

describe("hreflang", () => {
  it("中英兩頁產生一樣的對照（雙向），x-default 指英文", () => {
    const expected = { "zh-Hant": "/", en: "/en", "x-default": "/en" };
    expect(languageAlternates("/")).toEqual(expected);
    expect(languageAlternates("/en")).toEqual(expected);
  });

  it("只有中文的頁面沒有 hreflang、沒有 og:locale:alternate", () => {
    expect(languageAlternates("/radar/cards")).toBeUndefined();
    expect(ogLocale("/radar/cards")).toEqual({ locale: "zh_TW" });
  });

  it("og:locale 跟著語言、sitemap 用絕對網址（首頁不帶結尾斜線）", () => {
    expect(ogLocale("/en")).toEqual({ locale: "en_US", alternateLocale: ["zh_TW"] });
    expect(sitemapLanguages("/")).toEqual({ "zh-Hant": "https://kbs0830.com", en: "https://kbs0830.com/en", "x-default": "https://kbs0830.com/en" });
  });
});

describe("介面字串", () => {
  it("英文字典跟中文一樣多條、英文沒有漢字（字典的型別擋缺漏，這裡再擋漏翻）", () => {
    expect(Object.keys(UI.en).sort()).toEqual(Object.keys(UI["zh-Hant"]).sort());
    for (const [key, value] of Object.entries(UI.en)) {
      const text = typeof value === "function" ? (value as (...a: unknown[]) => string)(1, 2) : value;
      expect(text, key).not.toMatch(/\p{Script=Han}/u);
    }
  });
});

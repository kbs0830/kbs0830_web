import { describe, expect, it } from "vitest";
import type { Route } from "next";
import { chinesePath, englishPath, hasEnglish, hasJapanese, japanesePath, landingLocale, localeHref, localeOf } from "./config";
import { languageAlternates, ogLocale, sitemapLanguages } from "./seo";
import { UI } from "./ui";
import { zhOnlyChar } from "./zh-only-chars";

// 雙語版的網址規則（2026-12-01，待辦 A4）：中文沒有前綴、英文 /en；只有翻好的頁面有英文版
describe("網址轉換", () => {
  it("中文 → 英文：首頁是 /en，沒有英文版的回 null", () => {
    expect(englishPath("/")).toBe("/en");
    expect(englishPath("/tools/election-map")).toBeNull();
    expect(englishPath("/tools")).toBe("/en/tools"); // 英文工具總覽（2026-12-03 包 B）
    // 部落格：列表頁有英文版，文章只有 EN_POSTS 列的幾篇有（細節在 features/blog/lib/blog-en.test.ts）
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
    // 2026-12-07 首頁改版第二批：/projects、/about 是真的頁面（以前 307 回首頁錨點），有英文版
    expect(hasEnglish("/projects")).toBe(true);
    expect(englishPath("/about")).toBe("/en/about");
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
    expect(localeHref("en", "/tools/election-map" as Route)).toBe("/tools/election-map");
    expect(localeHref("en", "/blog" as Route)).toBe("/en/blog");
    expect(localeHref("zh-Hant", "/" as Route)).toBe("/");
  });
});

// 日文版第一階段（2026-12-02）：旅行工具＋首頁；沒翻的頁面不能有日文網址
describe("日文版的網址規則", () => {
  it("中文 → 日文：首頁是 /ja，有翻的工具有日文網址、沒翻的是 null", () => {
    expect(japanesePath("/")).toBe("/ja");
    expect(japanesePath("/tools")).toBe("/ja/tools");
    expect(japanesePath("/tools/jpy")).toBe("/ja/tools/jpy");
    expect(japanesePath("/tools/fukuoka-weather/12")).toBe("/ja/tools/fukuoka-weather/12");
    expect(hasJapanese("/tools/fukuoka-weather/0")).toBe(false);
    expect(hasJapanese("/tools/fukuoka-weather/13")).toBe(false);
    expect(hasJapanese("/tools/tokyo-weather/3")).toBe(true);
    expect(hasJapanese("/tools/vram")).toBe(false);
    expect(hasJapanese("/blog")).toBe(false);
    expect(hasJapanese("/projects/kbs0830-web")).toBe(false);
  });

  it("機場距離：只有日本出發→台灣的路線有日文版", () => {
    expect(hasJapanese("/tools/airport-distance/fuk-tpe")).toBe(true);
    expect(hasJapanese("/tools/airport-distance/oka-khh")).toBe(true);
    expect(hasJapanese("/tools/airport-distance/tpe-fuk")).toBe(false);
    expect(hasJapanese("/tools/airport-distance")).toBe(false);
  });

  it("日文 → 中文、語言判斷", () => {
    expect(chinesePath("/ja")).toBe("/");
    expect(chinesePath("/ja/tools/jpy")).toBe("/tools/jpy");
    expect(chinesePath("/en/tools/jpy")).toBe("/tools/jpy");
    expect(localeOf("/ja")).toBe("ja");
    expect(localeOf("/ja/tools/jpy")).toBe("ja");
    expect(localeOf("/jam")).toBe("zh-Hant");
    expect(localeOf("/jaz/tools")).toBe("zh-Hant");
  });

  it("localeHref：日文頁先找日文版、再找英文版、最後中文頁，並告訴你會落在哪種語言", () => {
    expect(localeHref("ja", "/tools/jpy" as Route)).toBe("/ja/tools/jpy");
    expect(landingLocale("ja", "/tools/jpy")).toBe("ja");
    expect(localeHref("ja", "/resume" as Route)).toBe("/en/resume"); // 沒有日文版、有英文版
    expect(landingLocale("ja", "/resume")).toBe("en");
    expect(localeHref("ja", "/tools/vram" as Route)).toBe("/en/tools/vram");
    expect(localeHref("ja", "/radar/cards" as Route)).toBe("/radar/cards"); // 都沒有 → 中文
    expect(landingLocale("ja", "/radar/cards")).toBe("zh-Hant");
    expect(localeHref("ja", "/#about" as Route)).toBe("/ja#about");
    // 英文頁的規則不變：不會連到日文版
    expect(localeHref("en", "/tools/jpy" as Route)).toBe("/en/tools/jpy");
    expect(localeHref("en", "/tools/fukuoka-weather" as Route)).toBe("/en/tools/fukuoka-weather"); // 2026-12-02 天氣頁有英文版了
    expect(localeHref("en", "/tools" as Route)).toBe("/en/tools"); // 英文工具總覽（2026-12-03 包 B；之前只有中文＋日文）
  });
});

describe("hreflang", () => {
  it("三種語言都有的頁面：中・英・日互指（雙向），x-default 指英文", () => {
    const expected = { "zh-Hant": "/tools/jpy", en: "/en/tools/jpy", ja: "/ja/tools/jpy", "x-default": "/en/tools/jpy" };
    expect(languageAlternates("/tools/jpy")).toEqual(expected);
    expect(languageAlternates("/en/tools/jpy")).toEqual(expected);
    expect(languageAlternates("/ja/tools/jpy")).toEqual(expected);
  });

  it("天氣頁（2026-12-02 起中・英・日三向）：9 城的城市頁與每月 12 頁都互指，x-default 指英文", () => {
    const expected = { "zh-Hant": "/tools/osaka-weather", en: "/en/tools/osaka-weather", ja: "/ja/tools/osaka-weather", "x-default": "/en/tools/osaka-weather" };
    expect(languageAlternates("/tools/osaka-weather")).toEqual(expected);
    expect(languageAlternates("/en/tools/osaka-weather")).toEqual(expected);
    expect(languageAlternates("/ja/tools/osaka-weather")).toEqual(expected);
    expect(languageAlternates("/en/tools/sapporo-weather/12")).toEqual({ "zh-Hant": "/tools/sapporo-weather/12", en: "/en/tools/sapporo-weather/12", ja: "/ja/tools/sapporo-weather/12", "x-default": "/en/tools/sapporo-weather/12" });
    expect(hasEnglish("/tools/okinawa-weather/0")).toBe(false);
    expect(hasEnglish("/tools/okinawa-weather/13")).toBe(false);
    expect(hasEnglish("/tools/okinawa-weather/03")).toBe(false);
    expect(ogLocale("/ja/tools/osaka-weather")).toEqual({ locale: "ja_JP", alternateLocale: ["zh_TW", "en_US"] });
  });

  it("小工具總覽：中英日三種互相指向（2026-12-03 包 B 加了 /en/tools；之前只有中文＋日文，x-default 指中文）", () => {
    const expected = { "zh-Hant": "/tools", en: "/en/tools", ja: "/ja/tools", "x-default": "/en/tools" };
    expect(languageAlternates("/tools")).toEqual(expected);
    expect(languageAlternates("/en/tools")).toEqual(expected);
    expect(languageAlternates("/ja/tools")).toEqual(expected);
    expect(ogLocale("/ja/tools")).toEqual({ locale: "ja_JP", alternateLocale: ["zh_TW", "en_US"] });
  });

  it("中英兩頁產生一樣的對照（雙向），x-default 指英文", () => {
    // 2026-12-02 日文版加入後，首頁是中・英・日三向
    const expected = { "zh-Hant": "/", en: "/en", ja: "/ja", "x-default": "/en" };
    expect(languageAlternates("/")).toEqual(expected);
    expect(languageAlternates("/en")).toEqual(expected);
    expect(languageAlternates("/ja")).toEqual(expected);
  });

  it("只有中文的頁面沒有 hreflang、沒有 og:locale:alternate", () => {
    expect(languageAlternates("/radar/cards")).toBeUndefined();
    expect(ogLocale("/radar/cards")).toEqual({ locale: "zh_TW" });
  });

  it("og:locale 跟著語言、sitemap 用絕對網址（首頁不帶結尾斜線）", () => {
    expect(ogLocale("/en")).toEqual({ locale: "en_US", alternateLocale: ["zh_TW", "ja_JP"] });
    expect(ogLocale("/ja")).toEqual({ locale: "ja_JP", alternateLocale: ["zh_TW", "en_US"] });
    expect(sitemapLanguages("/")).toEqual({ "zh-Hant": "https://kbs0830.com", en: "https://kbs0830.com/en", ja: "https://kbs0830.com/ja", "x-default": "https://kbs0830.com/en" });
  });
});

describe("介面字串", () => {
  it("日文字典跟中文一樣多條、沒有繁體中文獨有的字（日文可以有漢字）", () => {
    expect(Object.keys(UI.ja).sort()).toEqual(Object.keys(UI["zh-Hant"]).sort());
    for (const [key, value] of Object.entries(UI.ja)) {
      const text = typeof value === "function" ? (value as (...a: unknown[]) => string)(1, 2) : value;
      expect(zhOnlyChar(text), key).toBeNull();
    }
  });

  it("英文字典跟中文一樣多條、英文沒有漢字（字典的型別擋缺漏，這裡再擋漏翻）", () => {
    expect(Object.keys(UI.en).sort()).toEqual(Object.keys(UI["zh-Hant"]).sort());
    for (const [key, value] of Object.entries(UI.en)) {
      const text = typeof value === "function" ? (value as (...a: unknown[]) => string)(1, 2) : value;
      expect(text, key).not.toMatch(/\p{Script=Han}/u);
    }
  });
});

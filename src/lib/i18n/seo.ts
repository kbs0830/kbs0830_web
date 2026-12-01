import { SITE_URL } from "@/lib/site/site";
import { chinesePath, englishPath, LOCALE_INFO, localeOf, type Locale } from "./config";

// 雙語版的 SEO 小工具（2026-12-01，待辦 A4）：hreflang（alternates.languages）跟 og:locale 都從這裡產生，
// 有英文版的頁面兩種語言互相指向對方——hreflang 一定要雙向，只有一邊寫 Google 會整組忽略（e2e/i18n.spec.ts 會擋）。
// x-default 指英文：給語言都對不上的人（例如日、韓）看英文比繁中好懂；不影響 / 預設顯示中文（使用者：「預設中文沒問題」）。

/** 某一頁（任一語言的網址）的 hreflang 對照；那一頁沒有英文版回 undefined（只有中文的頁面不寫 hreflang） */
export function languageAlternates(path: string): Record<string, string> | undefined {
  const zh = localeOf(path) === "en" ? chinesePath(path) : path;
  const en = englishPath(zh);
  if (!en) return undefined;
  return { [LOCALE_INFO["zh-Hant"].hreflang]: zh, [LOCALE_INFO.en.hreflang]: en, "x-default": en };
}

/** og:locale＋有另一種語言時的 og:locale:alternate */
export function ogLocale(path: string, locale: Locale = localeOf(path)) {
  const other: Locale = locale === "en" ? "zh-Hant" : "en";
  return {
    locale: LOCALE_INFO[locale].ogLocale,
    ...(languageAlternates(path) && { alternateLocale: [LOCALE_INFO[other].ogLocale] }),
  };
}

/** sitemap 用：絕對網址版的 hreflang */
export function sitemapLanguages(path: string): Record<string, string> | undefined {
  const alt = languageAlternates(path);
  if (!alt) return undefined;
  return Object.fromEntries(Object.entries(alt).map(([k, v]) => [k, `${SITE_URL}${v === "/" ? "" : v}`]));
}

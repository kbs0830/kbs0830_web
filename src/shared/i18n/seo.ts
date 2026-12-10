import { SITE_URL } from "@/shared/site/site";
import { chinesePath, englishPath, japanesePath, LOCALE_INFO, localeOf, ZH_MOVED, type Locale } from "./config";

// 多語版的 SEO 小工具（2026-12-01 雙語版，待辦 A4；2026-12-02 加日文）：hreflang（alternates.languages）跟 og:locale 都從這裡產生，
// 同一頁的每個語言版本互相指向（含自己）——hreflang 一定要雙向，只有一邊寫 Google 會整組忽略（e2e/i18n.spec.ts、i18n-ja.spec.ts 會擋）。
// x-default 指英文：給語言都對不上的人（例如韓）看英文比繁中好懂；沒有英文版的頁面（日文＋中文）x-default 指中文。
// 不影響 / 預設顯示中文（使用者：「預設中文沒問題」）。

/** 某一頁（任一語言的網址）的 hreflang 對照；那一頁只有中文時回 undefined（只有中文的頁面不寫 hreflang） */
export function languageAlternates(path: string): Record<string, string> | undefined {
  const zh = localeOf(path) === "zh-Hant" ? path : chinesePath(path);
  const en = englishPath(zh);
  const ja = japanesePath(zh);
  if (!en && !ja) return undefined;
  if (ZH_MOVED[zh]) return undefined; // 中文版已轉址、只剩英文頁：沒有第二種語言可以對照
  return {
    [LOCALE_INFO["zh-Hant"].hreflang]: zh,
    ...(en && { [LOCALE_INFO.en.hreflang]: en }),
    ...(ja && { [LOCALE_INFO.ja.hreflang]: ja }),
    "x-default": en ?? zh,
  };
}

/** og:locale＋有其他語言時的 og:locale:alternate */
export function ogLocale(path: string, locale: Locale = localeOf(path)) {
  const langs = languageAlternates(path);
  const others = (["zh-Hant", "en", "ja"] as const).filter((l) => l !== locale && langs?.[LOCALE_INFO[l].hreflang]);
  return {
    locale: LOCALE_INFO[locale].ogLocale,
    ...(others.length > 0 && { alternateLocale: others.map((l) => LOCALE_INFO[l].ogLocale) }),
  };
}

/** sitemap 用：絕對網址版的 hreflang */
export function sitemapLanguages(path: string): Record<string, string> | undefined {
  const alt = languageAlternates(path);
  if (!alt) return undefined;
  return Object.fromEntries(Object.entries(alt).map(([k, v]) => [k, `${SITE_URL}${v === "/" ? "" : v}`]));
}

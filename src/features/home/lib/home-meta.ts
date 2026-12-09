import type { Metadata } from "next";
import { SITE_URL } from "@/shared/site/site";
import { siteConfig as cfg } from "@/config/site.config";
import { DEFAULT_IMAGE } from "@/shared/site/share-meta";
import { languageAlternates, ogLocale } from "@/shared/i18n/seo";
import { homeHref, type Locale } from "@/shared/i18n/config";

// 首頁的 metadata（中文 / 跟英文 /en，2026-12-01 雙語版）。兩個 root layout 拿它當全站預設，首頁的 page.tsx 再補 hreflang。
// layout 的 alternates 只放 canonical：子頁面自己宣告 alternates 會整個蓋掉，但萬一哪頁忘了寫，也不會繼承到指向首頁的 hreflang。
// 根目錄的 app/opengraph-image.tsx 不在 (zh) 底下、不會自動掛上，圖片要明確寫（2026-12-01 搬進路由群組時首頁 og:image 不見過）。

export function homeMetadata(locale: Locale): Metadata & { alternates: NonNullable<Metadata["alternates"]> } {
  const en = locale === "en";
  const ja = locale === "ja";
  const path = homeHref(locale);
  // 中文版の headline はもともと日本語（「学生開発者 · Portfolio」）なので、日文版は末尾だけ変えて title を重複させない（2026-12-02 SEO 健檢：/ と /ja が同じ title だった）
  const title = `${cfg.name} — ${en ? cfg.headlineEn : ja ? "学生開発者 · ポートフォリオ" : cfg.headline}`;
  const tagline = ja ? cfg.taglineJa : en ? cfg.taglineEn : cfg.tagline;
  const images = [DEFAULT_IMAGE]; // app/opengraph-image.tsx 本來就全是英文，中英文共用
  return {
    title,
    description: ja ? cfg.longTaglineJa : en ? cfg.longTaglineEn : cfg.longTagline,
    alternates: {
      canonical: path,
      languages: languageAlternates(path),
      types: { ...(ja ? {} : { "text/markdown": en ? "/en/index.md" : "/index.md" }), "application/rss+xml": "/feed.xml" },
    },
    openGraph: { title: `${cfg.name} — Portfolio`, description: tagline, url: en ? `${SITE_URL}/en` : ja ? `${SITE_URL}/ja` : SITE_URL, type: "website", ...ogLocale(path, locale), images },
    twitter: { card: "summary_large_image", title, description: tagline, images },
  };
}

/** root layout 用：同上，但不帶 hreflang（alternates 只留 canonical＋types、og 不寫 locale:alternate）——
 *  沒自己寫 alternates／openGraph 的子頁面會繼承 layout 的，不能讓它們繼承「我有英文版」 */
export function layoutMetadata(locale: Locale): Metadata {
  const { alternates, openGraph, ...rest } = homeMetadata(locale);
  const og = { ...openGraph, alternateLocale: undefined } as Metadata["openGraph"];
  return {
    metadataBase: new URL(SITE_URL),
    ...rest,
    // 全站預設：允許搜尋結果、Discover 用大圖（2026-12-02）。頁面自己設 robots（noindex 的後台、tag 頁等）會整個取代這個，不會繼承
    robots: { index: true, follow: true, "max-image-preview": "large" },
    alternates: { canonical: alternates.canonical, types: alternates.types },
    openGraph: og,
  };
}

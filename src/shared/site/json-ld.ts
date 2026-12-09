import { EMAIL, GITHUB_URL, INSTAGRAM_URL, LINKEDIN_URL, PERSON_ID, SITE_URL } from "@/shared/site/site";
import { siteConfig as cfg } from "@/config/site.config";
import type { Locale } from "@/shared/i18n/config";

// 結構化資料（schema.org）的產生函式（TODO V7，2026-11-27）：工具頁的 WebApplication、工具頁／文章頁的 BreadcrumbList 共用。
// HowTo 已停用不做。FAQPage（2026-12-02 起，工具頁常見問答）：Google 2023 起一般網站的 FAQ 不再顯示成摘要，
// 加它是為了讓 ChatGPT 搜尋、Perplexity 這類 AI 搜尋好引用，不是為了 Google 的版面。
// 只放網站本來就公開的資訊（頁名、說明、網址），不放人名跟個資。

/** 麵包屑。items 是「名稱＋站內路徑」，第一個通常是首頁 */
export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
  };
}

/** 常見問答（工具頁）：問題與答案都是頁面上看得到的同一份文字 */
export function faqPageLd(items: { q: string; a: string }[], locale: Locale = "zh-Hant") {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: locale === "en" ? "en" : locale === "ja" ? "ja" : "zh-Hant",
    mainEntity: items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } })),
  };
}

/** 工具頁：免費的網頁應用程式 */
export function webApplicationLd(tool: { name: string; description: string; path: string; inLanguage?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    description: tool.description,
    url: `${SITE_URL}${tool.path}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (web browser)",
    isAccessibleForFree: true,
    inLanguage: tool.inLanguage ?? "zh-Hant",
    offers: { "@type": "Offer", price: "0", priceCurrency: "TWD" },
  };
}

/**
 * 全站每頁都有的 Person＋WebSite（中英兩個 root layout 共用，2026-12-01 雙語版）。
 * 兩種語言的 Person 用同一個 @id（PERSON_ID），搜尋引擎會認成同一個人；英文版只換 description／jobTitle 的語言。
 * 本名只放在 alternateName 這種不會顯示在頁面上的欄位（CLAUDE.md Key Constraints 1），
 * 列出中文名跟各種英文拼法，讓搜「李秉威」「Li Ping-Wei」的人／AI 能對應到這個網站。
 * 只放確定正確的資料（學歷英文校名 2026-11-28 使用者給的）。
 */
export function siteJsonLd(locale: Locale) {
  const en = locale === "en";
  const ja = locale === "ja";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": PERSON_ID,
        name: cfg.name,
        alternateName: cfg.altNames,
        url: SITE_URL,
        image: `${SITE_URL}${encodeURI(cfg.image)}`,
        email: EMAIL,
        jobTitle: cfg.jobTitle,
        description: ja ? cfg.personDescriptionJa : en ? cfg.personDescriptionEn : cfg.personDescription,
        address: {
          "@type": "PostalAddress",
          addressLocality: cfg.address.locality,
          addressCountry: cfg.address.country,
        },
        alumniOf: cfg.schools.map((x) => ({
          "@type": x.kind === "college" ? "CollegeOrUniversity" : "HighSchool",
          name: ja ? x.nameJa : en ? x.nameEn : x.name,
          alternateName: en ? x.name : x.nameEn,
        })),
        knowsLanguage: cfg.languages,
        // Facebook 2026-11-05 依使用者要求先拿掉（頁面上也隱藏了），要恢復一起加回來
        sameAs: [GITHUB_URL, LINKEDIN_URL, INSTAGRAM_URL],
        knowsAbout: cfg.knowsAbout,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: cfg.name,
        // 網站有中英兩種語言（英文在 /en），兩個 root layout 輸出同一個 WebSite 節點
        inLanguage: ["zh-Hant", "en", "ja"],
        author: { "@id": PERSON_ID },
      },
    ],
  };
}

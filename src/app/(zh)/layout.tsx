import type { Metadata } from "next";
import { GITHUB_URL, INSTAGRAM_URL, PERSON_ID, EMAIL, SITE_URL } from "@/lib/site/site";
import { siteConfig as cfg } from "@/config/site.config"; // 名字、簡介、學歷這些「是誰的網站」的資料（TODO E12）
import SiteDocument from "@/components/layout/SiteDocument";
import { DEFAULT_IMAGE } from "@/lib/site/share-meta";
import "../globals.css";

// 中文版的 root layout（2026-12-01 雙語版，待辦 A4）：現有頁面全部在 (zh) 這個路由群組裡，括號不會出現在網址，所以中文網址一個都沒變。
// 英文版在 app/en/，有自己的 root layout（<html lang="en">）；兩邊跨過去是整頁載入（Next 對多個 root layout 的行為）。
// 對不到任何路由的網址由 app/global-not-found.tsx 處理（多個 root layout 時沒有單一的 layout 可以包 404）。

export const metadata: Metadata = {
  title: `${cfg.name} — ${cfg.headline}`,
  description: cfg.longTagline,
  metadataBase: new URL(SITE_URL),
  // 子頁面自己宣告 alternates 會整個蓋掉這裡，所以這行的 Markdown 版只對首頁有效（各頁自己有寫）
  alternates: { canonical: "/", types: { "text/markdown": "/index.md", "application/rss+xml": "/feed.xml" } },
  openGraph: {
    title: `${cfg.name} — Portfolio`,
    description: cfg.tagline,
    url: SITE_URL,
    type: "website",
    // 根目錄的 app/opengraph-image.tsx 不在 (zh) 底下，不會自動掛上（2026-12-01 搬進路由群組後首頁的 og:image 不見了，測試站抓到），要明確寫
    images: [DEFAULT_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `${cfg.name} — ${cfg.headline}`,
    description: cfg.tagline,
    images: [DEFAULT_IMAGE],
  },
};

// Person＋WebSite，全站每頁都有。本名只放在這種不會顯示在頁面上的欄位（CLAUDE.md Key Constraints 1），
// alternateName 列出中文名跟各種英文拼法，讓搜「李秉威」「Li Ping-Wei」的人／AI 能對應到這個網站。
// 只放確定正確的資料：學歷只寫高科大（高中校名的英文寫法還沒跟使用者確認）。
const jsonLd = {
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
      description: cfg.personDescription,
      address: {
        "@type": "PostalAddress",
        addressLocality: cfg.address.locality,
        addressCountry: cfg.address.country,
      },
      alumniOf: cfg.schools.map((x) => ({
        "@type": x.kind === "college" ? "CollegeOrUniversity" : "HighSchool",
        name: x.name,
        alternateName: x.nameEn,
      })),
      knowsLanguage: cfg.languages,
      // Facebook 2026-11-05 依使用者要求先拿掉（頁面上也隱藏了），要恢復一起加回來
      sameAs: [GITHUB_URL, INSTAGRAM_URL],
      knowsAbout: cfg.knowsAbout,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: cfg.name,
      inLanguage: "zh-Hant",
      author: { "@id": PERSON_ID },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <SiteDocument lang="zh-Hant" jsonLd={jsonLd} skipLabel="跳到主要內容">
      {children}
    </SiteDocument>
  );
}

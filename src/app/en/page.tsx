import type { Metadata } from "next";
import NavBar from "@/components/layout/NavBar";
import BackToTop from "@/components/layout/BackToTop";
import FooterLive from "@/components/live/FooterLive";
import LocalClock from "@/components/live/LocalClock";
import VisitorStats from "@/components/live/VisitorStats";
import { PresenceCount } from "@/components/live/Presence";
import KeyboardShortcuts from "@/components/layout/KeyboardShortcuts";
import HeroSection from "@/components/sections/HeroSection";
import AboutSection from "@/components/sections/AboutSection";
import PortfolioSection from "@/components/sections/PortfolioSection";
import ContactSection from "@/components/sections/ContactSection";
import HomeTools from "@/components/sections/HomeTools";
import LatestPosts from "@/components/sections/LatestPosts";
import { PERSON_ID, SITE_URL } from "@/lib/site/site";
import JsonLd from "@/components/ui/JsonLd";
import SiteFooter from "@/components/layout/SiteFooter";
import { HOME_WIDTH } from "@/components/layout/home-width";
import { homeMetadata } from "@/lib/site/home-meta";

// 英文首頁 /en（2026-12-01 雙語版，待辦 A4）：跟中文首頁同一組區塊，傳 locale="en"。
// 跟中文版不一樣的地方：
//   - 「最新文章」列的是有英文版的那幾篇（content/blog-en，2026-12-01 第三階段加上）
//   - 沒有終端機模式、Konami 彩蛋：輸出都是中文，第二階段再翻
// hreflang：/ ⇄ /en，x-default 指英文（lib/i18n/seo.ts）
const home = homeMetadata("en");
export const metadata: Metadata = { alternates: home.alternates, openGraph: home.openGraph };

export default function EnglishHome() {
  return (
    <>
      {/* 首頁＝這個人的個人檔案頁（跟中文版同一個 Person @id） */}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${SITE_URL}/en`, inLanguage: "en", mainEntity: { "@id": PERSON_ID } }} />
      <NavBar />
      <main id="main" tabIndex={-1} className="outline-hidden">
        {/* 順序同中文首頁（2026-12-07 第二批 #1）：精選作品、工具、精簡自介、記事、聯絡 */}
        <HeroSection locale="en" />
        <PortfolioSection locale="en" />
        <HomeTools locale="en" />
        <AboutSection locale="en" />
        <LatestPosts locale="en" />
        <ContactSection locale="en" />
      </main>
      <SiteFooter
        width={HOME_WIDTH}
        inset="inner"
        locale="en"
        extra={
          <>
            <LocalClock />
            <PresenceCount />
            <VisitorStats />
            <FooterLive className="text-xs text-(--muted) font-light font-mono" />
          </>
        }
      />
      <BackToTop />
      <KeyboardShortcuts />
    </>
  );
}

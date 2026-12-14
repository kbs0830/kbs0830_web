import type { Metadata } from "next";
import NavBar from "@/shared/layout/NavBar";
import BackToTop from "@/shared/layout/BackToTop";
import FooterLive from "@/features/home/components/FooterLive";
import VisitorStats from "@/features/stats/components/VisitorStats";
import { PresenceCount } from "@/features/stats/components/Presence";
import KeyboardShortcuts from "@/shared/layout/KeyboardShortcuts";
import HeroSection from "@/features/home/components/HeroSection";
import AboutSection from "@/features/home/components/AboutSection";
import PortfolioSection from "@/features/home/components/PortfolioSection";
import HomeLive from "@/features/home/components/HomeLive";
import HomeMarketLine from "@/features/home/components/HomeMarketLine";
import ContactSection from "@/features/home/components/ContactSection";
import HomeTools from "@/features/home/components/HomeTools";
import LatestPosts from "@/features/home/components/LatestPosts";
import { PERSON_ID, SITE_URL } from "@/shared/site/site";
import JsonLd from "@/shared/ui/JsonLd";
import SiteFooter from "@/shared/layout/SiteFooter";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import { homeMetadata } from "@/features/home/lib/home-meta";

// 英文首頁 /en（2026-12-01 雙語版，待辦 A4）：跟中文首頁同一組區塊，傳 locale="en"。
// 跟中文版不一樣的地方：
//   - 「最新文章」列的是有英文版的那幾篇（content/blog-en，2026-12-01 第三階段加上）
//   - 沒有終端機模式、Konami 彩蛋：輸出都是中文，第二階段再翻
// hreflang：/ ⇄ /en，x-default 指英文（shared/i18n/seo.ts）
const home = homeMetadata("en");
export const metadata: Metadata = { alternates: home.alternates, openGraph: home.openGraph };

export default function EnglishHome() {
  return (
    <>
      {/* 首頁＝這個人的個人檔案頁（跟中文版同一個 Person @id） */}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${SITE_URL}/en`, inLanguage: "en", mainEntity: { "@id": PERSON_ID } }} />
      <NavBar />
      <main id="main" tabIndex={-1} className="outline-hidden">
        {/* 順序同中文首頁（2026-12-08 第二輪）：作品、自介、工具、記事、聯絡 */}
        <HeroSection locale="en" />
        <PortfolioSection locale="en" />
        <HomeMarketLine locale="en" />
        <HomeLive locale="en" />
        <AboutSection locale="en" />
        <HomeTools locale="en" />
        <LatestPosts locale="en" />
        <ContactSection locale="en" />
      </main>
      <SiteFooter
        width={HOME_WIDTH}
        inset="inner"
        locale="en"
        extra={
          <>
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

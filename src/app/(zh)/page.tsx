import type { Metadata } from "next";
import NavBar from "@/shared/layout/NavBar";
import BackToTop from "@/shared/layout/BackToTop";
import FooterLive from "@/features/home/components/FooterLive";
import VisitorStats from "@/features/stats/components/VisitorStats";
import { PresenceCount } from "@/features/stats/components/Presence";
import KeyboardShortcuts from "@/shared/layout/KeyboardShortcuts";
import KonamiEgg from "@/features/fun/components/KonamiEgg";
import TerminalMode from "@/features/fun/components/TerminalMode";
import HeroSection from "@/features/home/components/HeroSection";
import AboutSection from "@/features/home/components/AboutSection";
import PortfolioSection from "@/features/home/components/PortfolioSection";
import HomeLive from "@/features/home/components/HomeLive";
import HomeMarketLine from "@/features/home/components/HomeMarketLine";
import ContactSection from "@/features/home/components/ContactSection";
import HomeTools from "@/features/home/components/HomeTools";
import LatestPosts from "@/features/home/components/LatestPosts";
import { listedProjects as projects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { PERSON_ID, SITE_URL } from "@/shared/site/site";
import JsonLd from "@/shared/ui/JsonLd";
import SiteFooter from "@/shared/layout/SiteFooter";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import { homeMetadata } from "@/features/home/lib/home-meta";

// 首頁的 hreflang（2026-12-01 雙語版）：中文 / ⇄ 英文 /en。layout 那份刻意不帶（見 home-meta.ts）
const home = homeMetadata("zh-Hant");
export const metadata: Metadata = { alternates: home.alternates, openGraph: home.openGraph };

// 終端機 `ls projects` 的輸出，在 server 排好再傳給 client 元件
const projectListing = projects.map((p) => `${p.slug.padEnd(24)} ${p.status}`).join("\n");
// 終端機 `blog` 的輸出：最新 8 篇（日期＋標題＋網址），一樣在 server 排好
const blogListing = getAllPosts()
  .slice(0, 8)
  .map((p) => `${p.date}  ${p.title}\n            /blog/${p.slug}`)
  .join("\n");

export default function Home() {
  return (
    <>
      {/* 告訴搜尋引擎「首頁就是這個人的個人檔案頁」，人名搜尋比較容易把首頁對上 layout 的 Person */}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: SITE_URL, mainEntity: { "@id": PERSON_ID } }} />
      <NavBar />
      <main id="main" tabIndex={-1} className="outline-hidden">
        {/* 2026-12-08 首頁大改版第二輪（使用者決定）：作品 → 自介 → 工具 → 記事 → 聯絡，編號 01 Work／02 About／03 Tools／04 Blog／05 Contact，鍵盤 1～5 同一組。
            以下是上一版的紀錄——順序（2026-12-07 第二批 #1，三家 AI 討論後的共識）：首頁訪客主要是想認識人的，桌機 Hero 已經有熱門工具快選（手機 Hero 不放，工具區塊在作品後面） →
            精選作品、工具、精簡自介、最新文章、聯絡；區塊編號 01 Work／02 Tools／03 About／04 Blog／05 Contact，鍵盤 1～5 對應同一組（KeyboardShortcuts）。
            （第一批 B1 一度是工具、作品、自介…；完整作品在 /projects、完整自介在 /about） */}
        <HeroSection />
        <PortfolioSection />
        {/* 2026-12-14：手機的今日市場氣氛（兩行字，lg 以下；桌機在 02 Live 裡） */}
        <HomeMarketLine locale="zh-Hant" />
        {/* 2026-12-14 八方討論共識 3：桌機（lg 以上）才有的 02 Live · 仕組み；手機只有一個空的 hidden section，不載入內容 */}
        <HomeLive locale="zh-Hant" />
        <AboutSection />
        <HomeTools />
        <LatestPosts />
        <ContactSection />
      </main>
      <SiteFooter
        width={HOME_WIDTH}
        inset="inner"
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
      <KonamiEgg />
      <TerminalMode projectListing={projectListing} blogListing={blogListing} />
    </>
  );
}

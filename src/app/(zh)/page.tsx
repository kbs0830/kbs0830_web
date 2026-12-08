import type { Metadata } from "next";
import NavBar from "@/components/layout/NavBar";
import BackToTop from "@/components/layout/BackToTop";
import FooterLive from "@/components/live/FooterLive";
import LocalClock from "@/components/live/LocalClock";
import VisitorStats from "@/components/live/VisitorStats";
import { PresenceCount } from "@/components/live/Presence";
import KeyboardShortcuts from "@/components/layout/KeyboardShortcuts";
import KonamiEgg from "@/components/fun/KonamiEgg";
import TerminalMode from "@/components/fun/TerminalMode";
import HeroSection from "@/components/sections/HeroSection";
import AboutSection from "@/components/sections/AboutSection";
import PortfolioSection from "@/components/sections/PortfolioSection";
import ContactSection from "@/components/sections/ContactSection";
import HomeTools from "@/components/sections/HomeTools";
import LatestPosts from "@/components/sections/LatestPosts";
import { listedProjects as projects } from "@/lib/content/projects";
import { getAllPosts } from "@/lib/content/blog";
import { PERSON_ID, SITE_URL } from "@/lib/site/site";
import JsonLd from "@/components/ui/JsonLd";
import SiteFooter from "@/components/layout/SiteFooter";
import { HOME_WIDTH } from "@/components/layout/home-width";
import { homeMetadata } from "@/lib/site/home-meta";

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
            <LocalClock />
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

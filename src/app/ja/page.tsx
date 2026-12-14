import type { Metadata } from "next";
import NavBar from "@/shared/layout/NavBar";
import BackToTop from "@/shared/layout/BackToTop";
import FooterLive from "@/features/home/components/FooterLive";
import { PresenceCount } from "@/features/stats/components/Presence";
import KeyboardShortcuts from "@/shared/layout/KeyboardShortcuts";
import HeroSection from "@/features/home/components/HeroSection";
import ContactSection from "@/features/home/components/ContactSection";
import HomeTools from "@/features/home/components/HomeTools";
import { JaAbout, JaPortfolio } from "@/features/home/components/JaHome";
import HomeMarketJa from "@/features/home/components/HomeMarketJa";
import HomeMarketLine from "@/features/home/components/HomeMarketLine";
import { PERSON_ID, SITE_URL } from "@/shared/site/site";
import JsonLd from "@/shared/ui/JsonLd";
import SiteFooter from "@/shared/layout/SiteFooter";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import { homeMetadata } from "@/features/home/lib/home-meta";

// 日本語版ホーム /ja（2026-12-02 日文版第一階段）：精簡版（封面＋自己紹介＋製作物＋連絡先）。
// 封面と連絡先は中英文と同じ区塊（locale="ja"）、自己紹介・製作物は日本語専用の精簡版（features/home/components/JaHome.tsx）。
// 置かないもの：最新記事（記事は日本語版なし）、ターミナルモード・Konami（出力が中国語）、訪問統計（頁尾の数字は言語に依存しない小物だけ残す）。
// hreflang：/ ⇄ /en ⇄ /ja、x-default は英語（shared/i18n/seo.ts）
const home = homeMetadata("ja");
export const metadata: Metadata = { alternates: home.alternates, openGraph: home.openGraph };

export default function JapaneseHome() {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${SITE_URL}/ja`, inLanguage: "ja", mainEntity: { "@id": PERSON_ID } }} />
      <NavBar />
      <main id="main" tabIndex={-1} className="outline-hidden">
        {/* 順序同中英文首頁（2026-12-08 第二輪）：製作物、自己紹介、ツール、連絡先（最新記事はなし）。番号は 01 Work／02 About／03 Tools／04 Contact */}
        <HeroSection locale="ja" />
        <JaPortfolio />
        <HomeMarketLine locale="ja" />
        {/* 2026-12-14 第四批：今日のマーケット（PC だけ、番号なし。スマホは空の非表示 section のみ） */}
        <HomeMarketJa />
        <JaAbout />
        <HomeTools locale="ja" />
        <ContactSection locale="ja" />
      </main>
      <SiteFooter
        width={HOME_WIDTH}
        inset="inner"
        locale="ja"
        extra={
          <>
            <PresenceCount />
            <FooterLive className="text-xs text-(--muted) font-light font-mono" />
          </>
        }
      />
      <BackToTop />
      <KeyboardShortcuts />
    </>
  );
}

import type { Metadata } from "next";
import NavBar from "@/components/layout/NavBar";
import BackToTop from "@/components/layout/BackToTop";
import FooterLive from "@/components/live/FooterLive";
import LocalClock from "@/components/live/LocalClock";
import { PresenceCount } from "@/components/live/Presence";
import KeyboardShortcuts from "@/components/layout/KeyboardShortcuts";
import HeroSection from "@/components/sections/HeroSection";
import ContactSection from "@/components/sections/ContactSection";
import HomeTools from "@/components/sections/HomeTools";
import { JaAbout, JaPortfolio } from "@/components/sections/JaHome";
import { PERSON_ID, SITE_URL } from "@/lib/site/site";
import JsonLd from "@/components/ui/JsonLd";
import SiteFooter from "@/components/layout/SiteFooter";
import { HOME_WIDTH } from "@/components/layout/home-width";
import { homeMetadata } from "@/lib/site/home-meta";

// 日本語版ホーム /ja（2026-12-02 日文版第一階段）：精簡版（封面＋自己紹介＋製作物＋連絡先）。
// 封面と連絡先は中英文と同じ区塊（locale="ja"）、自己紹介・製作物は日本語専用の精簡版（components/sections/JaHome.tsx）。
// 置かないもの：最新記事（記事は日本語版なし）、ターミナルモード・Konami（出力が中国語）、訪問統計（頁尾の数字は言語に依存しない小物だけ残す）。
// hreflang：/ ⇄ /en ⇄ /ja、x-default は英語（lib/i18n/seo.ts）
const home = homeMetadata("ja");
export const metadata: Metadata = { alternates: home.alternates, openGraph: home.openGraph };

export default function JapaneseHome() {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${SITE_URL}/ja`, inLanguage: "ja", mainEntity: { "@id": PERSON_ID } }} />
      <NavBar />
      <main id="main" tabIndex={-1} className="outline-hidden">
        {/* 順序同中英文首頁（2026-12-07 第二批 #1）：製作物、ツール、自己紹介、連絡先（最新記事はなし）。番号は 01 Work／02 Tools／03 About／04 Contact */}
        <HeroSection locale="ja" />
        <JaPortfolio />
        <HomeTools locale="ja" />
        <JaAbout />
        <ContactSection locale="ja" />
      </main>
      <SiteFooter
        width={HOME_WIDTH}
        inset="inner"
        locale="ja"
        extra={
          <>
            <LocalClock />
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

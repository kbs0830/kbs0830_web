import type { Metadata } from "next";
import SiteDocument from "@/app/_shell/SiteDocument";
import { layoutMetadata } from "@/features/home/lib/home-meta";
import { siteJsonLd } from "@/shared/site/json-ld";
import { ui } from "@/shared/i18n/ui";
import "../globals.css";

// 日本語版の root layout（2026-12-02 日文版第一階段）：<html lang="ja"> を伺服器が直接出力する（検索エンジンが見る）。
// 英文版（app/en/layout.tsx）と同じ作り：外殻・metadata・JSON-LD は中英日で共用（SiteDocument、home-meta.ts、json-ld.ts）、違うのは言語だけ。
// app/ja/ の下にあるのは訳した頁（旅行ツール＋精簡ホーム）だけ。それ以外の /ja/xxx は 404（global-not-found）。
// 言語ごとの切り替えは別 root layout なので整頁載入（Next の仕様）。

export const metadata: Metadata = layoutMetadata("ja");

export default function JapaneseLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <SiteDocument lang="ja" jsonLd={siteJsonLd("ja")} skipLabel={ui("ja").skipToContent}>
      {children}
    </SiteDocument>
  );
}

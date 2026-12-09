import type { Metadata } from "next";
import SiteDocument from "@/app/_shell/SiteDocument";
import { layoutMetadata } from "@/features/home/lib/home-meta";
import { siteJsonLd } from "@/shared/site/json-ld";
import { ui } from "@/shared/i18n/ui";
import "../globals.css";

// 中文版的 root layout（2026-12-01 雙語版，待辦 A4）：現有頁面全部在 (zh) 這個路由群組裡，括號不會出現在網址，所以中文網址一個都沒變。
// 英文版在 app/en/，有自己的 root layout（<html lang="en">）；兩邊跨過去是整頁載入（Next 對多個 root layout 的行為）。
// 對不到任何路由的網址由 app/global-not-found.tsx 處理（多個 root layout 時沒有單一的 layout 可以包 404）。
// metadata（首頁的標題、分享卡）跟 Person／WebSite JSON-LD 跟英文版共用同一份產生函式：features/home/lib/home-meta.ts、shared/site/json-ld.ts。

export const metadata: Metadata = layoutMetadata("zh-Hant");

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <SiteDocument lang="zh-Hant" jsonLd={siteJsonLd("zh-Hant")} skipLabel={ui("zh-Hant").skipToContent}>
      {children}
    </SiteDocument>
  );
}

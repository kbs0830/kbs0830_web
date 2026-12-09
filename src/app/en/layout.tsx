import type { Metadata } from "next";
import SiteDocument from "@/app/_shell/SiteDocument";
import { layoutMetadata } from "@/features/home/lib/home-meta";
import { siteJsonLd } from "@/shared/site/json-ld";
import { ui } from "@/shared/i18n/ui";
import "../globals.css";

// 英文版的 root layout（2026-12-01 雙語版，待辦 A4）：<html lang="en"> 由伺服器直接輸出（Bing／ChatGPT 搜尋會看）。
// 只有翻好的頁面才在 app/en/ 底下有檔案；中文頁面在 app/(zh)/（路由群組，網址不變）。
// 中英文是兩個 root layout，互相切換是整頁載入；同一種語言裡面照常客戶端導覽（作品卡 → 作品頁的 ViewTransition 也在）。
// 外殼、metadata、JSON-LD 跟中文版共用（SiteDocument、home-meta.ts、json-ld.ts），只差語言。

export const metadata: Metadata = layoutMetadata("en");

export default function EnglishLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <SiteDocument lang="en" jsonLd={siteJsonLd("en")} skipLabel={ui("en").skipToContent}>
      {children}
    </SiteDocument>
  );
}

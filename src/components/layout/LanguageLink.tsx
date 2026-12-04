"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { chinesePath, englishPath, japanesePath, localeOf, type Locale } from "@/lib/i18n/config";

// 語言切換（2026-12-01 雙語版，待辦 A4）：只放在右上角選單跟頁尾，頁首不放——使用者：「只放在選單和頁尾，我主要是被AI查詢比較好被發現」。
// 2026-12-02 加日文：現在的語言以外的兩種都列出來（中文頁：English・日本語；英文頁：中文・日本語；日文頁：中文・English）。
// 那一頁沒有該語言版時連到該語言的首頁（title 寫清楚）；日文頁連到沒有的英文版時一樣連英文首頁。
// 中英日是三個 root layout，切過去是整頁載入（Next 的行為）；layout 的 Speculation Rules 會先在背景載好。
// 所以 Link 不預取（prefetch 預設 false）：預取的 RSC 在整頁載入時用不到，只是白白下載（/radar 頁尾一次 33KB×2，2026-12-04）。
// 連結文字本身就是目標語言，加 lang／hrefLang，螢幕閱讀器才會用對的發音念。
type Target = { locale: Locale; label: string; htmlLang: string; href: string; title?: string };

function targets(path: string): Target[] {
  const here = localeOf(path);
  const zh = here === "zh-Hant" ? path : chinesePath(path);
  // Route 是很大的聯集，三元／?? 會對它做子型別化簡（頁數多了 TS2590 too complex）：中間值先當 string，最後才轉 Route
  const en = englishPath(zh) as string | null;
  const ja = japanesePath(zh) as string | null;
  const all: Target[] = [
    { locale: "zh-Hant", label: "中文", htmlLang: "zh-Hant", href: zh },
    { locale: "en", label: "English", htmlLang: "en", href: (en ?? "/en") as Route, title: en ? "English version of this page" : here === "ja" || ja ? "This page has no English version — go to the English home page" : "This page is only in Chinese — go to the English home page" },
    { locale: "ja", label: "日本語", htmlLang: "ja", href: (ja ?? "/ja") as Route, title: ja ? "このページの日本語版" : "このページは日本語版がありません — 日本語のホームへ" },
  ];
  return all.filter((t) => t.locale !== here);
}

export default function LanguageLink({ className = "", onNavigate, prefetch }: { className?: string; onNavigate?: () => void; /** false＝不預先載入（後台頁尾用，見 SiteFooter） */ prefetch?: false }) {
  const path = usePathname() || "/";
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-3">
      {targets(path).map((t) => (
        <Link key={t.locale} href={t.href as Route} prefetch={prefetch ?? false} onClick={onNavigate} lang={t.htmlLang} hrefLang={t.htmlLang} title={t.title} className={className}>
          {t.label}
        </Link>
      ))}
    </span>
  );
}

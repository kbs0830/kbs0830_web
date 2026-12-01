"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { chinesePath, englishPath, localeOf } from "@/lib/i18n/config";

// 語言切換（2026-12-01 雙語版，待辦 A4）：只放在右上角選單跟頁尾，頁首不放——使用者：「只放在選單和頁尾，我主要是被AI查詢比較好被發現」。
// 中文頁顯示「English」、英文頁顯示「中文」；那一頁沒有英文版時連到英文首頁（title 寫清楚）。
// 中英文是兩個 root layout，切過去是整頁載入（Next 的行為）；layout 的 Speculation Rules 會先在背景載好。
// 連結文字本身就是目標語言，加 lang／hrefLang，螢幕閱讀器才會用對的發音念。
export default function LanguageLink({ className = "", onNavigate }: { className?: string; onNavigate?: () => void }) {
  const path = usePathname() || "/";
  const locale = localeOf(path);
  if (locale === "en") {
    return (
      <Link href={chinesePath(path)} onClick={onNavigate} lang="zh-Hant" hrefLang="zh-Hant" className={className}>
        中文
      </Link>
    );
  }
  const en = englishPath(path);
  return (
    <Link
      href={en ?? "/en"}
      onClick={onNavigate}
      lang="en"
      hrefLang="en"
      title={en ? "English version of this page" : "This page is only in Chinese — go to the English home page"}
      className={className}
    >
      English
    </Link>
  );
}

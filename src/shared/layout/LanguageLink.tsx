"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { chinesePath, englishPath, japanesePath, localeOf, ZH_MOVED, type Locale } from "@/shared/i18n/config";

// 語言切換（2026-12-01 雙語版，待辦 A4）：只放在右上角選單跟頁尾，頁首不放——使用者：「只放在選單和頁尾，我主要是被AI查詢比較好被發現」。
// 2026-12-02 加日文：現在的語言以外的兩種都列出來（中文頁：English・日本語；英文頁：中文・日本語；日文頁：中文・English）。
// 那一頁沒有該語言版時連到該語言的首頁（title 寫清楚）；日文頁連到沒有的英文版時一樣連英文首頁。
// 中英日是三個 root layout，切過去是整頁載入（Next 的行為）；layout 的 Speculation Rules 會先在背景載好。
// 所以 Link 不預取（prefetch 預設 false）：預取的 RSC 在整頁載入時用不到，只是白白下載（/radar 頁尾一次 33KB×2，2026-12-04）。
// 連結文字本身就是目標語言，加 lang／hrefLang，螢幕閱讀器才會用對的發音念。
type Target = { locale: Locale; label: string; htmlLang: string; href: string; title?: string };

function targets(path: string, withCurrent = false): Target[] {
  const here = localeOf(path);
  const zh = here === "zh-Hant" ? path : chinesePath(path);
  // Route 是很大的聯集，三元／?? 會對它做子型別化簡（頁數多了 TS2590 too complex）：中間值先當 string，最後才轉 Route
  const en = englishPath(zh) as string | null;
  const ja = japanesePath(zh) as string | null;
  const all: Target[] = [
    { locale: "zh-Hant", label: "中文", htmlLang: "zh-Hant", href: ZH_MOVED[zh] ?? zh },
    { locale: "en", label: "English", htmlLang: "en", href: (en ?? "/en") as Route, title: en ? "English version of this page" : here === "ja" || ja ? "This page has no English version — go to the English home page" : "This page is only in Chinese — go to the English home page" },
    { locale: "ja", label: "日本語", htmlLang: "ja", href: (ja ?? "/ja") as Route, title: ja ? "このページの日本語版" : "このページは日本語版がありません — 日本語のホームへ" },
  ];
  return withCurrent ? all : all.filter((t) => t.locale !== here);
}

export default function LanguageLink({ className = "", onNavigate, prefetch, track }: { className?: string; onNavigate?: () => void; /** false＝不預先載入（後台頁尾用，見 SiteFooter） */ prefetch?: false; /** data-track 前綴：給了就在每個連結加 `<前綴>-<語言>`（點擊彙總，usage-tracker） */ track?: string }) {
  const path = usePathname() || "/";
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-3">
      {targets(path).map((t) => (
        <Link key={t.locale} href={t.href as Route} prefetch={prefetch ?? false} onClick={onNavigate} data-track={track ? `${track}-${t.locale}` : undefined} lang={t.htmlLang} hrefLang={t.htmlLang} title={t.title} className={className}>
          {t.label}
        </Link>
      ))}
    </span>
  );
}

// 手機頂端列的精簡語言切換（2026-12-07 C5）：原本手機要打開選單才切得到語言，英日訪客（約 18% 來自日本）在第一屏看不到出口。
// 三個短碼 `繁 / JP / EN` 全部列出，目前語言用強調色（不是連結、aria-current），其他是連結（aria-label 寫全名給讀屏）。
// 字本身只佔內容寬（繁 16px、JP／EN 約 18px；頂端列的寬度很吃緊，390px 剩不到 10px），每個語言碼用 min-w-7（28px 寬 ≥ 24px，WCAG 2.5.8；24px 時「/」會貼到 JP／EN 的字）撐出可點範圍、上下用 ::before 擴到 44px 高；
// 「/」是零寬、疊在兩個語言碼的交界上：相鄰的可點範圍剛好貼齊、不重疊（之前左右各外擴 6px，在「/」上會疊在一起，後面的蓋掉前面的右半邊），
// e2e/navbar.spec.ts 量相鄰不重疊。
// 只在手機頂端列用（sm 以下），桌機照舊只在右上角選單跟頁尾。
const SHORT: Record<Locale, string> = { "zh-Hant": "繁", ja: "JP", en: "EN" };
const SHORT_ORDER: Locale[] = ["zh-Hant", "ja", "en"];
const FULL: Record<Locale, string> = { "zh-Hant": "中文", ja: "日本語", en: "English" };
// 可及名稱要包含看得到的字（WCAG 2.5.3 label in name）：「EN — English」
const nameOf = (loc: Locale) => `${SHORT[loc]} — ${FULL[loc]}`;

export function LanguageCompact({ className = "" }: { className?: string }) {
  const path = usePathname() || "/";
  const here = localeOf(path);
  const all = targets(path, true);
  return (
    <span className={`inline-flex items-center text-xs font-mono tracking-wide ${className}`}>
      {SHORT_ORDER.map((loc, i) => {
        const t = all.find((x) => x.locale === loc)!;
        const cell = "relative inline-flex items-center justify-center h-6 min-w-7 before:absolute before:inset-x-0 before:-inset-y-3 before:content-['']";
        return (
          <span key={loc} className="inline-flex items-center">
            {i > 0 && (
              <span aria-hidden className="relative inline-block w-0 text-(--border)">
                <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2">/</span>
              </span>
            )}
            {loc === here ? (
              // aria-label 放在沒有語意的 span 上讀屏不一定會念：短碼 aria-hidden、全名用 sr-only 文字（名稱仍含看得到的字）
              <span lang={t.htmlLang} aria-current="true" className={`${cell} text-(--accent)`}>
                <span aria-hidden>{SHORT[loc]}</span>
                <span className="sr-only">{nameOf(loc)}</span>
              </span>
            ) : (
              <Link href={t.href as Route} prefetch={false} lang={t.htmlLang} hrefLang={t.htmlLang} title={t.title} aria-label={nameOf(loc)} className={`${cell} text-(--muted) hover:text-(--accent) transition-colors`}>
                {SHORT[loc]}
              </Link>
            )}
          </span>
        );
      })}
    </span>
  );
}

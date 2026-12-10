"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Collapse from "@/shared/ui/Collapse";
import SiteIndex from "@/shared/layout/SiteIndex";
import PageMenu from "@/shared/layout/PageMenu";
import { useMenuDismiss } from "@/shared/client/menu-dismiss";
import QuickJumpButton from "@/shared/layout/QuickJumpButton";
import ThemeToggle from "@/shared/layout/ThemeToggle";
import { useMediaQuery, useScrolledPast } from "@/shared/client/hooks";
import { FRAME_WIDTH } from "@/shared/layout/home-width";
import LanguageLink, { LanguageCompact } from "@/shared/layout/LanguageLink";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";
import type { Locale } from "@/shared/i18n/config";

// 文字照語言換（2026-12-01 雙語版，英文首頁 /en 也用這個 NavBar）：中文是日文點綴（自己紹介…），英文 About／Work／Contact
// 順序（2026-12-08 首頁大改版第二輪，使用者決定：「製作物」排第一、履歷入口放導覽列）：製作物／工具／記事／自己紹介／連絡先／履歷。
// （2026-12-03 健檢包 A 時是工具排第一——首頁那時沒有工具入口；現在首頁有 03 Tools 區塊，工具留在第二個）
const workLink = { href: "#portfolio", key: "navWork", id: "portfolio" } as const;
const links = [
  workLink,
  { href: "#about",     key: "navAbout",   id: "about" },
  { href: "#contact",   key: "navContact", id: "contact" },
] as const;
// 區塊連結分兩段：製作物在工具、記事前面，自己紹介／連絡先在後面
const tailLinks = links.slice(1);

// 履歷：日文版還沒有，連到英文版
const resumeHref = { "zh-Hant": "/resume", en: "/en/resume", ja: "/en/resume" } as const satisfies Record<Locale, string>;

// 「工具」連到各語言的工具總覽（英文總覽 /en/tools 2026-12-03 包 B 做好）
const toolsHref = { "zh-Hant": "/tools", en: "/en/tools", ja: "/ja/tools" } as const satisfies Record<Locale, string>;

// 圖示按鈕：版面上佔 32×32（負 margin 抵銷），實際可點範圍 44×44（2026-12-03 包 A，原本 40×44）。
// 按鈕間距 12px（gap-3）：寬 44 往左右各多 6px，跟隔壁剛好貼齊不重疊
const hitArea = "w-11 h-11 -m-1.5";
const iconButton = `${hitArea} flex items-center justify-center text-(--muted) hover:text-(--accent) transition-colors`;

// 桌機的文字連結：上下各擴 12px，平板用手指點也有 44px 高（版面不變）
// 3xl（≥1920）15px：2026-12-10 桌機改版，2K 上 14px 跟 112px 的名字比例太懸殊
const deskLinkBase = "inline-block py-3 -my-3 text-sm 3xl:text-[15px] font-light tracking-wide transition-colors";
const deskLink = `${deskLinkBase} text-(--muted) hover:text-(--accent)`;

// 登入（2026-12-07 首頁改版第二批 #2）：從頂端列移進選單（SiteIndex 最後一列「站長」）——手機頂端列加了語言切換之後放不下，訪客也用不到。
// 2026-11-29 使用者曾說「我的登陸按鈕消失了」所以放回頂端列；這次是總機轉達的決定，要放回去：加回這個膠囊＋兩處 <Link href="/login">（git 歷史有）

// group-hover：滑鼠移上去跟旁邊的搜尋鈕、主題鈕一樣變強調色（2026-12-01 桌機實機檢查：三顆圖示鈕只有這顆移上去沒反應）
// 手機抽屜的文字連結（44px 高）
const drawerLink = "flex items-center min-h-11 text-[15px] font-light tracking-wide transition-colors";

const lineClass = "block w-5 h-px bg-(--muted) group-hover:bg-(--accent) transition duration-200";

export default function NavBar() {
  const solid = useScrolledPast(60);
  const isDesktop = useMediaQuery("(width >= 640px)");
  const [activeSection, setActiveSection] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerOpen = menuOpen && !isDesktop;
  // 抽屜裡的全站目錄：手機寬度出現過一次就一直掛著（視窗拉寬再縮回來，裡面「小工具」展開的狀態還在）
  const [drawerIndex, setDrawerIndex] = useState(false);
  if (isDesktop === false && !drawerIndex) setDrawerIndex(true);
  const locale = useLocale();
  const t = ui(locale);
  const zhOnlyNav = locale === "zh-Hant"; // ブログ（記事）は中文版のみ。英文・日文のホームには置かない

  useEffect(() => {
    const observers = links.flatMap(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return [];
      const obs = new IntersectionObserver(
        // 離開時也要清掉（TODO F5）：原本只在進入時設定，捲回 Hero 時「自己紹介」會一直亮著
        ([entry]) => setActiveSection((cur) => (entry.isIntersecting ? id : cur === id ? "" : cur)),
        { rootMargin: "-40% 0px -55% 0px" }
      );
      obs.observe(el);
      return [obs];
    });
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  // 手機選單：焦點、Esc、點外面、捲動收起（useMenuDismiss，子頁面的 PageMenu 共用）
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeMenu = () => setMenuOpen(false);
  useMenuDismiss(drawerOpen, closeMenu, { container: headerRef, button: buttonRef, panel: drawerRef });

  return (
    <header
      ref={headerRef}
      className={`nav-fade fixed top-0 left-0 right-0 z-50 enter-up ${solid ? "is-solid" : ""}`}
      style={{ "--enter-duration": "0.6s", "--enter-distance": "-16px" } as React.CSSProperties}
    >
      <div className="scroll-progress absolute top-0 left-0 right-0 h-[2px] bg-(--accent)" />

      {/* xl 以上滿版（四角框架，home-width.ts FRAME_WIDTH）：logo 貼左 40px／64px，跟 Hero 左下的天氣同一條邊 */}
      <nav className={`${FRAME_WIDTH} mx-auto px-6 xl:px-10 3xl:px-16 py-4 flex items-center justify-between`}>
        <Link
          href="#top"
          className="inline-block py-3 -my-3 text-sm font-light tracking-[0.2em] max-[374px]:tracking-[0.12em] text-(--text) hover:text-(--accent) transition-colors font-mono"
        >
          kbs0830
        </Link>

        {/* Desktop */}
        {/* 640～768px 七個連結＋四顆按鈕放一行會擠，間距先縮成 16px（2026-12-08 多了履歷；640 寬時要截圖確認 kbs0830 跟「製作物」之間還有空） */}
        <ul className="hidden sm:flex gap-4 md:gap-7 items-center">
          <li>
            <a
              href={workLink.href}
              aria-current={activeSection === workLink.id ? "location" : undefined}
              className={`${deskLinkBase} ${activeSection === workLink.id ? "text-(--accent)" : "text-(--muted) hover:text-(--accent)"}`}
            >
              {t[workLink.key]}
            </a>
          </li>
          <li>
            <a href={toolsHref[locale]} className={deskLink}>
              {t.navTools}
            </a>
          </li>
          {/* F12（2026-11-26 使用者選「先做」）：從首頁直接到部落格。英文、日文首頁不放（文章只有中文） */}
          {zhOnlyNav && (
            <li>
              <Link href="/blog" className={deskLink}>
                {t.navBlog}
              </Link>
            </li>
          )}
          {tailLinks.map(({ href, key, id }) => (
            <li key={href}>
              <a
                href={href}
                aria-current={activeSection === id ? "location" : undefined}
                className={`${deskLinkBase} ${
                  activeSection === id ? "text-(--accent)" : "text-(--muted) hover:text-(--accent)"
                }`}
              >
                {t[key]}
              </a>
            </li>
          ))}
          <li>
            <Link href={resumeHref[locale]} data-track="nav-resume" className={deskLink}>
              {t.navResume}
            </Link>
          </li>
          <li className="flex items-center gap-3">
            <QuickJumpButton icon className={iconButton} />
            <ThemeToggle className={iconButton} />
            {/* 2026-11-29 使用者：「電腦版右上角做一個像手機版的列表」：全站目錄＋小工具（跟子頁面同一個 PageMenu） */}
            <PageMenu className="ml-2" buttonClassName={hitArea} panelClassName="mt-5" />
          </li>
        </ul>

        {/* Mobile controls */}
        <div className="flex sm:hidden items-center gap-3 max-[374px]:gap-2">
          {/* 2026-12-07 C5：語言切換直接露出（原本只在選單裡）。選單裡那份（LanguageLink）留著。
              第二批 #2：登入移進選單後頂端列寬鬆多了（原本第一批為了塞進登入膠囊把間距、logo 字距都收了），375px 以下才收間距到 8px、logo 字距 0.12em；
              359px 以下還是放不下（logo＋語言＋三顆圖示），那個寬度只留選單裡的語言切換 */}
          <LanguageCompact className="max-[359px]:hidden" />
          <QuickJumpButton icon className={iconButton} />
          <ThemeToggle className={iconButton} />
          <button
            ref={buttonRef}
            onClick={() => setMenuOpen((v) => !v)}
            className={`group ${hitArea} flex flex-col items-center justify-center gap-[5px]`}
            aria-label={t.menu}
            aria-expanded={drawerOpen}
          >
            <span className={`${lineClass} group-aria-expanded:translate-y-[6px] group-aria-expanded:rotate-45`} />
            <span className={`${lineClass} group-aria-expanded:opacity-0`} />
            <span className={`${lineClass} group-aria-expanded:-translate-y-[6px] group-aria-expanded:-rotate-45`} />
          </button>
        </div>
      </nav>

      {/* Mobile drawer（視窗拉寬到桌機版時自動收起） */}
      <Collapse open={drawerOpen} className={`sm:hidden bg-(--bg) ${drawerOpen ? "border-t border-(--border)" : ""}`}>
        <div ref={drawerRef} className="px-6 py-4">
          {/* flex-wrap：多了語言切換（2026-12-01），360px 的手機放不下一行時換到下一行（靠右）。順序同桌機：製作物／工具／記事／自己紹介／連絡先／履歷 */}
          <ul className="flex flex-wrap gap-x-6">
            <li>
              <a
                href={workLink.href}
                aria-current={activeSection === workLink.id ? "location" : undefined}
                onClick={() => setMenuOpen(false)}
                className={`${drawerLink} ${activeSection === workLink.id ? "text-(--accent)" : "text-(--muted)"}`}
              >
                {t[workLink.key]}
              </a>
            </li>
            <li>
              <a href={toolsHref[locale]} onClick={() => setMenuOpen(false)} className={`${drawerLink} text-(--muted)`}>
                {t.navTools}
              </a>
            </li>
            {zhOnlyNav && (
              <li>
                <Link href="/blog" onClick={() => setMenuOpen(false)} className={`${drawerLink} text-(--muted)`}>
                  {t.navBlog}
                </Link>
              </li>
            )}
            {tailLinks.map(({ href, key, id }) => (
              <li key={href}>
                <a
                  href={href}
                  aria-current={activeSection === id ? "location" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`${drawerLink} ${activeSection === id ? "text-(--accent)" : "text-(--muted)"}`}
                >
                  {t[key]}
                </a>
              </li>
            ))}
            <li>
              <Link href={resumeHref[locale]} data-track="nav-resume" onClick={() => setMenuOpen(false)} className={`${drawerLink} text-(--muted)`}>
                {t.navResume}
              </Link>
            </li>
            {/* 語言切換（使用者：只放選單和頁尾，頁首不動） */}
            <li className="ml-auto">
              <LanguageLink onNavigate={closeMenu} className={`${drawerLink} text-(--muted)`} />
            </li>
          </ul>
          {/* 全站頁面（2026-11-24：手機上頁尾不再列頁面，全部收在這裡） */}
          <div className="mt-3 pt-4 border-t border-(--border) max-h-[60svh] overflow-y-auto overscroll-contain">
            {/* 水合後、手機寬度出現過才放（2026-12-08，UI/UX 審查 U6）：桌機選單（PageMenu）已經有同一份目錄，伺服器 HTML 只留那份（爬蟲看得到全部連結）；
                抽屜關著載入、要 JS 才打得開，水合前不需要裡面的東西。首頁 HTML 少一份選單約 23 KB */}
            {drawerIndex && <SiteIndex onNavigate={closeMenu} locale={locale} />}
          </div>
        </div>
      </Collapse>
    </header>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Collapse from "@/components/ui/Collapse";
import SiteIndex from "@/components/layout/SiteIndex";
import PageMenu from "@/components/layout/PageMenu";
import { useMenuDismiss } from "@/lib/client/menu-dismiss";
import QuickJumpButton from "@/components/layout/QuickJumpButton";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { useMediaQuery, useScrolledPast } from "@/lib/client/hooks";
import { HOME_WIDTH } from "@/components/layout/home-width";
import LanguageLink, { LanguageCompact } from "@/components/layout/LanguageLink";
import { useLocale } from "@/lib/client/use-locale";
import { ui } from "@/lib/i18n/ui";
import type { Locale } from "@/lib/i18n/config";

// 文字照語言換（2026-12-01 雙語版，英文首頁 /en 也用這個 NavBar）：中文是日文點綴（自己紹介…），英文 About／Work／Contact
// 順序（2026-12-03 全站 UI/UX 健檢包 A，使用者決定）：工具／記事／作品／關於／聯絡／登入——訪客多半是來用小工具的，
// 首頁原本沒有工具入口，從 Google 進工具頁、回首頁就找不到其他工具
const links = [
  { href: "#portfolio", key: "navWork",    id: "portfolio" },
  { href: "#about",     key: "navAbout",   id: "about" },
  { href: "#contact",   key: "navContact", id: "contact" },
] as const;

// 「工具」連到各語言的工具總覽（英文總覽 /en/tools 2026-12-03 包 B 做好）
const toolsHref = { "zh-Hant": "/tools", en: "/en/tools", ja: "/ja/tools" } as const satisfies Record<Locale, string>;

// 圖示按鈕：版面上佔 32×32（負 margin 抵銷），實際可點範圍 44×44（2026-12-03 包 A，原本 40×44）。
// 按鈕間距 12px（gap-3）：寬 44 往左右各多 6px，跟隔壁剛好貼齊不重疊
const hitArea = "w-11 h-11 -m-1.5";
const iconButton = `${hitArea} flex items-center justify-center text-(--muted) hover:text-(--accent) transition-colors`;

// 桌機的文字連結：上下各擴 12px，平板用手指點也有 44px 高（版面不變）
const deskLinkBase = "inline-block py-3 -my-3 text-sm font-light tracking-wide transition-colors";
const deskLink = `${deskLinkBase} text-(--muted) hover:text-(--accent)`;

// 登入（2026-12-07 首頁改版第二批 #2）：從頂端列移進選單（SiteIndex 最後一列「站長」）——手機頂端列加了語言切換之後放不下，訪客也用不到。
// 2026-11-29 使用者曾說「我的登陸按鈕消失了」所以放回頂端列；這次是總機轉達的決定，要放回去：加回這個膠囊＋兩處 <Link href="/login">（git 歷史有）

// group-hover：滑鼠移上去跟旁邊的搜尋鈕、主題鈕一樣變強調色（2026-12-01 桌機實機檢查：三顆圖示鈕只有這顆移上去沒反應）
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

      <nav className={`${HOME_WIDTH} mx-auto px-6 py-4 flex items-center justify-between`}>
        <Link
          href="#top"
          className="inline-block py-3 -my-3 text-sm font-light tracking-[0.2em] max-[374px]:tracking-[0.12em] text-(--text) hover:text-(--accent) transition-colors font-mono"
        >
          kbs0830
        </Link>

        {/* Desktop */}
        {/* 640～768px 六個連結＋四顆按鈕放一行會擠，間距先縮成 20px（640 寬時 kbs0830 跟「工具」之間還留約 20px） */}
        <ul className="hidden sm:flex gap-5 md:gap-8 items-center">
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
          {links.map(({ href, key, id }) => (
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
          {/* flex-wrap：多了語言切換（2026-12-01），360px 的手機放不下一行時換到下一行（靠右） */}
          <ul className="flex flex-wrap gap-x-6">
            <li>
              <a href={toolsHref[locale]} onClick={() => setMenuOpen(false)} className="flex items-center min-h-11 text-[15px] font-light tracking-wide text-(--muted)">
                {t.navTools}
              </a>
            </li>
            {zhOnlyNav && (
              <li>
                <Link href="/blog" onClick={() => setMenuOpen(false)} className="flex items-center min-h-11 text-[15px] font-light tracking-wide text-(--muted)">
                  {t.navBlog}
                </Link>
              </li>
            )}
            {links.map(({ href, key, id }) => (
              <li key={href}>
                <a
                  href={href}
                  aria-current={activeSection === id ? "location" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center min-h-11 text-[15px] font-light tracking-wide transition-colors ${
                    activeSection === id ? "text-(--accent)" : "text-(--muted)"
                  }`}
                >
                  {t[key]}
                </a>
              </li>
            ))}
            {/* 語言切換（使用者：只放選單和頁尾，頁首不動） */}
            <li className="ml-auto">
              <LanguageLink onNavigate={closeMenu} className="flex items-center min-h-11 text-[15px] font-light tracking-wide text-(--muted)" />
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

import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import Eyebrow from "@/shared/ui/Eyebrow";
import QuickJumpButton from "@/shared/layout/QuickJumpButton";
import { FRAME_WIDTH, PAGE_WIDTH } from "@/shared/layout/home-width";
import SiteFooter from "@/shared/layout/SiteFooter";
import ThemeToggle from "@/shared/layout/ThemeToggle";
import BackToTop from "@/shared/layout/BackToTop";
import PageMenu from "@/shared/layout/PageMenu";
import PageTopBar from "@/shared/layout/PageTopBar";
import { ui } from "@/shared/i18n/ui";
import { homeHref, type Locale } from "@/shared/i18n/config";

// 首頁以外的獨立頁面（/now、/uses、/blog、/resume、作品詳細頁、404）共用的外框：
// 置中的窄欄 + 左上角「← 返回」小連結。原本 7 個頁面逐字複製同一段。
// eyebrow / title / intro：/now、/uses、/blog、404 共用的「小標 + 大標 + 一段說明」開頭。
// printable：/resume 列印成 A4 時拿掉留白跟返回連結。
// 2026-11-23：右上角「搜尋」打開快速跳轉（QuickJump），最下面接全站頁尾（版權、語言、說明頁），子頁面不再是死路；全站目錄在右上角選單。
// 2026-11-24：右上角再加主題切換（TODO F1）。
// 2026-11-26：頁首固定在上方（TODO F2，PageTopBar），後台（compact）不固定。
// 外框用 flex-1（body 是 flex-col）把頁尾推到底，短頁面（404）頁尾也在畫面裡，不用 min-h-svh 把它擠出去。
// 2026-12-01 雙語版：locale="en" 的頁面（/en/...）返回連結回英文首頁、頁尾換英文字
export default function PageShell({
  locale = "zh-Hant",
  backHref = homeHref(locale),
  backLabel = ui(locale).backHome,
  printable = false,
  compact = false,
  narrow = false,
  eyebrow,
  title,
  intro,
  children,
}: {
  locale?: Locale;
  backHref?: Route;
  backLabel?: string;
  printable?: boolean;
  /** 站長後台用：上下留白、標題、說明都縮小（手機上一打開就看到內容） */
  compact?: boolean;
  /** 內容收到 max-w-3xl（約 770px）靠左：計算機、換算、表格類小工具（2026-11-30 美編）。頁首、頁尾照舊整寬，左緣同一條線 */
  narrow?: boolean;
  eyebrow?: string;
  title?: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  // 2026-11-26（TODO M2，使用者：「首頁滿版有張力，其他頁面擴一點」）：子頁 2xl→3xl、後台 3xl→4xl
  // 後台（compact）依螢幕加寬（2026-11-26 使用者：「2K 螢幕看了好擠」）：表格多，不是閱讀頁，可以用滿
  // 2026-11-26 使用者：「全部頁面跟首頁一樣的寬度（電腦版）」→ 子頁面也用 HOME_WIDTH（手機本來就滿版，不受影響）
  // 2026-12-10：首頁 1920 以上加寬，子頁不跟（PAGE_WIDTH 維持 1152）；頁首照首頁一樣 xl 以上滿版（外層 px-6＋這裡 xl:px-4＝40px、3xl:px-10＝64px）
  const pageWidth = PAGE_WIDTH;
  const width = `${pageWidth} ${printable ? "print:max-w-none" : ""}`;
  const barWidth = `${FRAME_WIDTH} xl:px-4 3xl:px-10`;
  return (
    <>
      <div className={`flex-1 bg-(--bg) px-6 ${compact ? "pb-6 sm:pb-12" : "pb-12 sm:pb-20"} ${printable ? "print:py-0 print:px-0" : ""}`}>
        <div aria-hidden className="scroll-progress fixed top-0 left-0 right-0 z-50 h-[2px] bg-(--accent) print:hidden" />
        <PageTopBar width={barWidth} sticky={!compact}>
            <Link
              href={backHref}
              prefetch={compact ? false : undefined}
              className="inline-block py-3.5 -my-3.5 text-xs tracking-[0.2em] text-(--muted) hover:text-(--accent) transition-colors font-mono"
            >
              ← {backLabel}
            </Link>
            {/* 2026-11-24 TODO F1：子頁面也能切深色模式。手機：搜尋改成圖示、多一個選單（全站目錄收在裡面）
                2026-12-03（全站 UI/UX 健檢包 A）：返回、搜尋、主題、選單可點範圍都撐到 44px（負 margin 抵銷，版面不變）。
                圖示鈕寬 44、版面佔 28：往左右各多 8px，跟 gap-4 的間距剛好貼齊 */}
            <div className="flex items-center gap-4">
              <span className="hidden sm:contents">
                <QuickJumpButton className="py-3.5 -my-3.5" />
              </span>
              <QuickJumpButton icon className="sm:hidden w-11 h-11 -mx-2 -my-3.5 flex items-center justify-center text-(--muted) hover:text-(--accent) transition-colors" />
              <ThemeToggle className="w-11 h-11 -mx-2 -my-3.5 flex items-center justify-center text-(--muted) hover:text-(--accent) transition-colors" />
              <PageMenu />
            </div>
        </PageTopBar>
        <main id="main" tabIndex={-1} className={`outline-hidden ${width} mx-auto`}>
          {/* narrow：2026-11-30 美編——日幣比價的銀行名在最左、金額在 1,296px，消費稅三個結果各隔 400px，眼睛要橫跨整個畫面才對得上 */}
          <div className={narrow ? "max-w-3xl print:max-w-none" : undefined}>
          {eyebrow && <Eyebrow className={compact ? "mt-2 mb-2" : "mt-4 mb-2 sm:mt-8 sm:mb-4"}>{eyebrow}</Eyebrow>}
          {title && <h1 className={`font-light text-(--text) font-serif ${compact ? "text-2xl sm:text-3xl mb-1" : "text-2xl sm:text-4xl mb-2 sm:mb-4"}`}>{title}</h1>}
          {intro && <p className={`text-sm font-light text-(--muted) leading-relaxed ${compact ? "mb-5" : "mb-6 sm:mb-14"}`}>{intro}</p>}
          {children}
          </div>
        </main>
      </div>
      {/* 頁尾跟內文同寬（不含 print:max-w-none，頁尾本來就 print:hidden） */}
      {/* compact＝後台：頁尾連結不預先載入（SiteFooter 的 prefetch 說明） */}
      <SiteFooter width={pageWidth} locale={locale} prefetch={!compact} />
      {/* 2026-11-24：子頁面在手機上也有右下角 ↑（桌機維持原樣，不加） */}
      <div className="print:hidden sm:hidden">
        <BackToTop />
      </div>
    </>
  );
}

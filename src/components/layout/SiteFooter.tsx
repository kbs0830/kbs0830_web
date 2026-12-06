import type { ReactNode } from "react";
import type { Route } from "next";
import BuildInfo from "@/components/live/BuildInfo";
import Link from "next/link";
import { POLICY_PAGES } from "@/lib/site/site-map";
import { OWNER_NAME } from "@/lib/site/site";
import LanguageLink from "@/components/layout/LanguageLink";
import { ui } from "@/lib/i18n/ui";
import { homeHref, localeHref, type Locale } from "@/lib/i18n/config";

const small = "text-xs text-(--muted) font-light font-mono";
// 點擊範圍：桌機往上下各擴 4px（外觀不變，WCAG 2.2 最小 24px，TODO M12）；
// 手機（2026-12-03 全站 UI/UX 健檢包 A）原本每一列撐到 44px 高；2026-12-06 使用者截圖「頁底真的分行分太開了」→ 手機改 32px 高、最窄 32px
// （仍大於 WCAG 2.2 AA 的 24px），版權與最後更新同一列、放不下才換行
const tap = "inline-flex items-center min-h-8 sm:min-h-0 sm:py-1 sm:-my-1";
// 「最後更新 2026-…」裡面有好幾段文字跟 <time>，inline-flex 會把中間的空格吃掉，改用 inline-block＋上下內距（12px 字的行高 16＋16＝32）
const tapText = "inline-block py-2 sm:py-1 sm:-my-1";
const navLinkBase = `text-[13px] sm:text-xs font-light font-mono ${tap} justify-center min-w-8 px-1.5 sm:min-w-0 sm:px-0 tracking-[0.1em] hover:text-(--accent) transition-colors`;
const navLink = `${navLinkBase} text-(--muted)`;

// 手機頁尾直接顯示的說明頁（其餘收進「更多」）
const MOBILE_KEEP: ReadonlySet<string> = new Set(["/privacy", "/accessibility"]);

// 版權年份（TODO F10）：網站 2026 年開站；之後用 build 時那個 commit 的年份，明年自動變「2026–2027」
const FIRST_YEAR = 2026;
const buildYear = new Date(process.env.BUILD_COMMIT_TIME || Date.now()).getFullYear();
const years = buildYear > FIRST_YEAR ? `${FIRST_YEAR}–${buildYear}` : String(FIRST_YEAR);

// 全站頁尾（2026-11-23）：上面是頁面索引（lib/site/site-map.ts），下面是版權＋最後更新（首頁多一塊即時資訊 extra）。
// 2026-11-29：頁面索引拿掉（全站目錄只在右上角選單），只剩即時資訊＋版權＋說明頁。
//
// 2026-11-24 手機重新設計（使用者：「頁尾排版要再想想，手機版 UI 設計很重要」）：
//   - 頁面索引只在 640px 以上顯示（三欄）；手機收進右上角選單（SiteIndex，使用者：「多利用右上角選單做收納」）
//   - 首頁即時資訊（時鐘／人數／造訪／Cloudflare）在手機自成一塊、放在版權上面
//     2026-11-26 改成短的項目並排、放不下才換行（使用者：「頁尾在手機版上是不是有點冗長」，一項一行時共 10 行）；
//     每一項自己 whitespace-nowrap，只會在項目之間換行
//   - 版權＋最後更新永遠在最底下
// inset：首頁的區塊是「max-w-6xl 裡面 px-6」（2026-11-26 從 5xl 放寬），子頁面（PageShell）是「外層 px-6、裡面 max-w-2xl」——
//   頁尾照各自的頁面走，左緣才會跟內文對齊（之前子頁面一律用首頁那種，頁尾比內文多縮 24px，TODO F3）
export default function SiteFooter({
  width = "max-w-2xl",
  inset = "outer",
  extra,
  className = "",
  locale = "zh-Hant",
  prefetch = true,
}: {
  width?: string;
  inset?: "inner" | "outer";
  extra?: ReactNode;
  className?: string;
  /** 英文頁（2026-12-01 雙語版）：說明頁、後台換英文字；連結照舊到中文的說明頁（還沒翻） */
  locale?: Locale;
  /** false＝頁尾的連結不預先載入（後台用）：Link 預設會在連結進到畫面時把整頁預先抓好，頁尾 11 個連結＝每次開後台短頁多 26 個請求、約 240KB（2026-12-03 實測）。
   *  後台頁面短、頁尾一打開就在畫面裡，而且站長在後台不會點它們 */
  prefetch?: boolean;
}) {
  const t = ui(locale);
  const pf = prefetch ? undefined : false;
  // 頁尾的其他連結（語言切換、說明頁、後台入口、更新紀錄）一律不預先載入（2026-12-04 全站載入成本）：
  // Link 預設會在連結進到畫面時把整頁抓好，短頁面（/radar、/privacy、工具頁）一打開頁尾就在畫面裡，實測 /radar 一載入就多 26 個請求、249KB
  // （其中 /ja、/en/radar 是另一個 root layout，切過去本來就是整頁載入，預取的 RSC 完全用不到；首頁 43KB、/ja 33KB、/en/radar 33KB）。
  // 這些連結點的人少，桌機滑過去時 Speculation Rules 會 prerender（SiteDocument），點下去照樣快；只有「kbs0830」（回首頁）維持預設預取
  const en = locale !== "zh-Hant"; // 説明頁の名前は英文版・日文版とも英語表記（日文版は英文版の頁へ連結）
  const policyLink = (p: (typeof POLICY_PAGES)[number]) => (
    <Link href={(locale === "ja" ? (localeHref(locale, p.href) as string) : (p.href as string)) as Route} prefetch={false} lang={locale === "ja" ? "en" : undefined} className={navLink}>
      {en ? p.en : p.short}
    </Link>
  );
  const box = inset === "inner" ? `${width} mx-auto px-6` : `${width} mx-auto`;
  return (
    <footer className={`border-t border-(--border) print:hidden ${inset === "outer" ? "px-6" : ""} ${className}`}>
      {/* 頁面索引（三欄）2026-11-29 拿掉：使用者看了桌機頁尾說「拿掉」——桌機右上角已經有同一份全站目錄（PageMenu／SiteIndex），
          頁尾再列一次是重複。選單的連結一直在 HTML 裡（收合而已），爬蟲照樣找得到 */}
      {/* 右下角固定的 ↑ 按鈕（BackToTop）會壓到最後幾行——sm 以上右側多留按鈕的寬度，寬螢幕時按鈕在欄位外面；
          手機不用留：頁尾進到畫面時按鈕自己淡出（2026-12-07，使用者「甲」） */}
      <div className={`${box} ${inset === "inner" ? "sm:pr-20 xl:pr-6" : "sm:pr-14 xl:pr-0"} pt-5 pb-6 sm:pt-8 sm:pb-8 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-x-4 gap-y-1 sm:gap-y-2`}>
        {extra && (
          <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-1.5 pb-4 mb-2 border-b border-(--border) sm:order-last sm:gap-y-1 sm:p-0 sm:m-0 sm:border-0">
            {extra}
          </div>
        )}
        <div className="flex flex-col sm:gap-2.5">
          <div className="flex flex-row flex-wrap items-center gap-x-3 sm:gap-1.5 sm:gap-x-4">
            <p className={`${small} tracking-[0.2em]`}>
              © {years} {OWNER_NAME} ·{" "}
              <Link href={homeHref(locale)} prefetch={pf} className={`${tap} hover:text-(--accent) transition-colors`}>kbs0830</Link>
            </p>
            <BuildInfo locale={locale} prefetch={false} className={`${small} ${tapText} self-start tracking-[0.1em] hover:text-(--accent) transition-colors`} />
            {/* 落款「自架於高雄」2026-11-26 拿掉（TODO M15 使用者備註：「自架於高雄拿掉」）；/colophon 還在頁面索引「本站」欄 */}
          </div>
          {/* 說明頁（2026-11-29）：版權下面一排小字，手機也看得到（上面的頁面索引手機不顯示）。清單在 site-map.ts 的 POLICY_PAGES */}
          <nav aria-label={t.policyNav}>
            {/* 手機：每個連結左右 6px 內距、間距 8px（看起來跟桌機的 16px 差不多），內距算在點擊範圍裡；-ml-1.5 讓第一個字跟上面對齊 */}
            <ul className="flex flex-wrap gap-x-1 -ml-1.5 sm:ml-0 sm:gap-x-4 sm:gap-y-1">
              {/* 語言切換（2026-12-01 雙語版；使用者：「只放在選單和頁尾，我主要是被AI查詢比較好被發現」）。放最前面，英文訪客一眼看得到 */}
              <li>
                <LanguageLink prefetch={false} className={`${navLinkBase} text-(--text)`} />
              </li>
              {POLICY_PAGES.map((p) => (
                <li key={p.href} className={MOBILE_KEEP.has(p.href) ? undefined : "hidden sm:block"}>
                  {policyLink(p)}
                </li>
              ))}
              {/* 手機（2026-12-07，使用者「丙」）：只直接放隱私權、無障礙，其餘收進「更多」；展開時這一格撐滿一列。桌機整格不顯示（上面的連結全部直接列出） */}
              <li className="sm:hidden has-[details[open]]:basis-full">
                <details className="group">
                  <summary className={`${navLink} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{t.more}</summary>
                  <ul className="flex flex-wrap gap-x-1">
                    {POLICY_PAGES.filter((p) => !MOBILE_KEEP.has(p.href)).map((p) => (
                      <li key={p.href}>{policyLink(p)}</li>
                    ))}
                  </ul>
                </details>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}

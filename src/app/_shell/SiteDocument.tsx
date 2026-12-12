import type { ReactNode } from "react";
import { fontVariables } from "@/app/fonts";
import { SERIF_WEBFONT_CSS } from "@/generated/serif-webfont";
import JsonLd from "@/shared/ui/JsonLd";
import WebVitals from "@/features/stats/components/WebVitals";
import VisitBeacon from "@/features/stats/components/VisitBeacon";
import Presence from "@/features/stats/components/Presence";
import BfcacheRefresh from "@/shared/layout/BfcacheRefresh";
import QuickJump from "@/shared/layout/QuickJump";
import ServiceWorkerRegister from "@/shared/layout/ServiceWorkerRegister";
import OfflineNotice from "@/shared/layout/OfflineNotice";
import ErrorReporter from "@/shared/layout/ErrorReporter";

// 整份 HTML 文件的外殼（<html>／<head>／<body>＋全站共用的小元件）。
// 2026-12-01 雙語版（待辦 A4）：網站分成兩個 root layout——中文 app/(zh)/layout.tsx、英文 app/en/layout.tsx，
// <html lang> 才能在伺服器端就輸出正確的語言（Bing 會看這個）。兩邊共用這一份，主題 script、字型、Speculation Rules
// 只維護一個地方。找不到網址時的 app/global-not-found.tsx 也用它（那裡不經過任何 layout）。
// globals.css 由各個 root layout 自己 import（Next 的全域 CSS 慣例放在 app/ 裡的檔案）。

// Speculation Rules（TODO Q13，2026-11-29）：滑過連結（手機是按下去）約 200ms 後，Chrome 就在背景把那一頁整頁載好，點下去幾乎瞬間。
// 不支援的瀏覽器直接忽略這段。背景載入時 JS 也會跑，所以造訪計數、在線人數都等「真的切過去」才送（shared/client/prerender.ts）；
// 伺服器端 raw-traffic／回應時間本來就不算 Sec-Purpose: prefetch 的請求。排除：後台、API、登入、檔案、直播畫面、Markdown 版。
// CSP 的 script-src 有 'unsafe-inline'，inline 的 speculationrules 就放行。
// 雙語版：中英文是兩個 root layout，互相切換是整頁載入——這裡讓那次整頁載入也是預先載好的
const speculationRules = JSON.stringify({
  prerender: [
    {
      where: {
        and: [
          { href_matches: "/*" },
          { not: { href_matches: ["/admin*", "/demo/admin*", "/api/*", "/login*", "/logout*", "/cdn-cgi/*", "/radar/live*", "/md/*", "/*.md", "/*.xml", "/*.json", "/*.txt", "/*.pdf"] } },
          { not: { selector_matches: "[rel~=nofollow], [download], [target=_blank]" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
});

export default function SiteDocument({
  lang,
  jsonLd,
  skipLabel,
  children,
}: {
  /** <html lang>：中文 zh-Hant、英文 en */
  lang: string;
  /** 全站每頁都有的 JSON-LD（Person＋WebSite） */
  jsonLd?: Record<string, unknown>;
  /** 「跳到主要內容」連結的文字 */
  skipLabel: string;
  children: ReactNode;
}) {
  return (
    <html
      lang={lang}
      className={`${fontVariables} h-full`}
      // globals.css 對 html 開了 smooth scroll；加這個 Next 換頁時才不會「慢慢捲」回頂端
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* 在 hydration 前同步套用主題，避免先閃一次淺色再切換造成的 FOUC。
            讀不到 localStorage / matchMedia（例如被封鎖或不支援）一律 fallback 回淺色。
            data-translator：瀏覽器有內建翻譯（Translator API）才顯示文章的「翻譯」列（PostTranslate）。原本水合後才畫出來，
            A21s 上整篇內文晚 2.5 秒往下跳 66px（2026-12-01 深色全站 CLS 0.247）；第一次繪製前決定，版面就不會動 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `{const d=document.documentElement.dataset;try{const s=localStorage.getItem('theme');d.theme=s==='dark'||s==='light'?s:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{d.theme='light'}if('Translator'in self)d.translator=''}`,
          }}
        />
        {/* 標題襯線字的切片 CSS（2026-11-29，scripts/build-serif-webfont.mjs）：用 script 插進來的樣式表不會擋住第一次繪製，
            preload 讓它跟 HTML 一起開始下載；沒開 JS 的走 noscript 照常載入。字到之前先用 globals.css 的後備字型（量過字寬，換字時版面不跳） */}
        <link rel="preload" href={SERIF_WEBFONT_CSS} as="style" />
        <script
          dangerouslySetInnerHTML={{
            __html: `{const l=document.createElement('link');l.rel='stylesheet';l.href=${JSON.stringify(SERIF_WEBFONT_CSS)};document.head.appendChild(l)}`,
          }}
        />
        <noscript>
          <link rel="stylesheet" href={SERIF_WEBFONT_CSS} />
          {/* 沒 JS 又不支援 CSS 捲動時間軸時，[data-reveal] 預設 opacity:0 會整頁空白（hallmark A4）；!important 蓋過 [data-reveal="up"] 的 translate */}
          <style>{`[data-reveal]{opacity:1!important;translate:none!important}`}</style>
        </noscript>
        {jsonLd && <JsonLd data={jsonLd} />}
      </head>
      <body className="min-h-full flex flex-col">
        {/* 跳到主要內容（TODO F6）：平常看不到，用鍵盤按第一下 Tab 才出現，不用每頁先 Tab 過整排導覽 */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-sm focus:bg-(--accent) focus:text-(--bg) focus:text-sm"
        >
          {skipLabel}
        </a>
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: speculationRules }} />
        {/* 前端錯誤回報到 Sentry（只在正式網域、沒設 SENTRY_DSN 就不動作，shared/client/error-report.ts）；放最前面，越早掛上越早接得到錯 */}
        <ErrorReporter />
        <WebVitals />
        <VisitBeacon />
        <ServiceWorkerRegister />
        <Presence />
        <BfcacheRefresh />
        {children}
        <QuickJump />
        <OfflineNotice />
      </body>
    </html>
  );
}

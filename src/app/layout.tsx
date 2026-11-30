import type { Metadata } from "next";
import { fontVariables } from "./fonts";
import { SERIF_WEBFONT_CSS } from "@/generated/serif-webfont";
import { GITHUB_URL, INSTAGRAM_URL, PERSON_ID, EMAIL, SITE_URL } from "@/lib/site/site";
import { siteConfig as cfg } from "@/config/site.config"; // 名字、簡介、學歷這些「是誰的網站」的資料（TODO E12）
import JsonLd from "@/components/ui/JsonLd";
import WebVitals from "@/components/stats/WebVitals";
import VisitBeacon from "@/components/stats/VisitBeacon";
import Presence from "@/components/live/Presence";
import QuickJump from "@/components/layout/QuickJump";
import ServiceWorkerRegister from "@/components/layout/ServiceWorkerRegister";
import OfflineNotice from "@/components/layout/OfflineNotice";
import "./globals.css";

export const metadata: Metadata = {
  title: `${cfg.name} — ${cfg.headline}`,
  description: cfg.longTagline,
  metadataBase: new URL(SITE_URL),
  // 子頁面自己宣告 alternates 會整個蓋掉這裡，所以這行的 Markdown 版只對首頁有效（各頁自己有寫）
  alternates: { canonical: "/", types: { "text/markdown": "/index.md", "application/rss+xml": "/feed.xml" } },
  openGraph: {
    title: `${cfg.name} — Portfolio`,
    description: cfg.tagline,
    url: SITE_URL,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${cfg.name} — ${cfg.headline}`,
    description: cfg.tagline,
  },
};

// Person＋WebSite，全站每頁都有。本名只放在這種不會顯示在頁面上的欄位（CLAUDE.md Key Constraints 1），
// alternateName 列出中文名跟各種英文拼法，讓搜「李秉威」「Li Ping-Wei」的人／AI 能對應到這個網站。
// 只放確定正確的資料：學歷只寫高科大（高中校名的英文寫法還沒跟使用者確認）。
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: cfg.name,
      alternateName: cfg.altNames,
      url: SITE_URL,
      image: `${SITE_URL}${encodeURI(cfg.image)}`,
      email: EMAIL,
      jobTitle: cfg.jobTitle,
      description: cfg.personDescription,
      address: {
        "@type": "PostalAddress",
        addressLocality: cfg.address.locality,
        addressCountry: cfg.address.country,
      },
      alumniOf: cfg.schools.map((x) => ({
        "@type": x.kind === "college" ? "CollegeOrUniversity" : "HighSchool",
        name: x.name,
        alternateName: x.nameEn,
      })),
      knowsLanguage: cfg.languages,
      // Facebook 2026-11-05 依使用者要求先拿掉（頁面上也隱藏了），要恢復一起加回來
      sameAs: [GITHUB_URL, INSTAGRAM_URL],
      knowsAbout: cfg.knowsAbout,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: cfg.name,
      inLanguage: "zh-Hant",
      author: { "@id": PERSON_ID },
    },
  ],
};

// Speculation Rules（TODO Q13，2026-11-29）：滑過連結（手機是按下去）約 200ms 後，Chrome 就在背景把那一頁整頁載好，點下去幾乎瞬間。
// 不支援的瀏覽器直接忽略這段。背景載入時 JS 也會跑，所以造訪計數、在線人數都等「真的切過去」才送（lib/client/prerender.ts）；
// 伺服器端 raw-traffic／回應時間本來就不算 Sec-Purpose: prefetch 的請求。排除：後台、API、登入、檔案、直播畫面、Markdown 版。
// CSP 的 script-src 有 'unsafe-inline'，inline 的 speculationrules 就放行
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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="zh-Hant"
      className={`${fontVariables} h-full`}
      // globals.css 對 html 開了 smooth scroll；加這個 Next 換頁時才不會「慢慢捲」回頂端
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* 在 hydration 前同步套用主題，避免先閃一次淺色再切換造成的 FOUC。
            讀不到 localStorage / matchMedia（例如被封鎖或不支援）一律 fallback 回淺色。 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `{const d=document.documentElement.dataset;try{const s=localStorage.getItem('theme');d.theme=s==='dark'||s==='light'?s:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{d.theme='light'}}`,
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
        </noscript>
        <JsonLd data={jsonLd} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* 跳到主要內容（TODO F6）：平常看不到，用鍵盤按第一下 Tab 才出現，不用每頁先 Tab 過整排導覽 */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-sm focus:bg-(--accent) focus:text-(--bg) focus:text-sm"
        >
          跳到主要內容
        </a>
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: speculationRules }} />
        <WebVitals />
        <VisitBeacon />
        <ServiceWorkerRegister />
        <Presence />
        {children}
        <QuickJump />
        <OfflineNotice />
      </body>
    </html>
  );
}

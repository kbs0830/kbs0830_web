import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

// 只給 root layout（SiteDocument）用。global-error.tsx 以前也 import 這裡（共用同一份宣告，免得 Next 產生兩份 @font-face），
// 但 inlineCss 下 global-error 的字型 CSS 會在每一頁的 RSC payload 再出現一次（9 KB）；2026-12-12 起 global-error 不 import，
// 改由 global-error.css 直接給這三個變數——改了下面的 variable 名稱，global-error-css.test.ts 會擋。
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

// 變數直接叫 --font-mono（Tailwind 的 font-mono 對到它）。2026-11 之前叫 --font-geist-mono、
// globals.css 另外把 --font-mono 寫成 "JetBrains Mono"——那個字體根本沒載入，全站等寬字
// 其實都是訪客電腦的 Consolas／細明體，Geist Mono 每次被 preload 卻沒人用
const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["300", "400"],
});

// Noto Serif JP 的完整字（2026-11-29 起不經 next/font/google）：next/font 會把 124 片切片的 @font-face 打包成一支擋住首屏的 CSS
// （Brotli 後 33KB，手機 Fast 4G 1.2～1.4 秒）。改成自己放在 public/fonts/serif/，layout.tsx 用 script 非同步插入那支 CSS，
// 字型家族名稱照舊叫 "Noto Serif JP"（globals.css 的 --font-serif、RadarCards 的 canvas）。產生方式見 scripts/build-serif-webfont.mjs。
// 實測 16 頁正式站，襯線字只用到 300、400 兩個字重；那批切片是 300～400 的可變字型

// 首頁襯線體用到的 43 個字（TODO Q18，2026-11-29）：Google 的 Noto Serif JP 被切成 124 片，首頁那 43 個字散在 12 片裡，手機一開首頁就下載約 330KB；
// 這裡只放那 43 個字的 300／400 兩個字重（各約 7KB，scripts/build-serif-subset.py 產生），unicode-range 只涵蓋這 43 個字。
// 其他字（別頁的標題、之後新增的字）不在範圍內，瀏覽器會往後找自架的完整版（public/fonts/serif/），所以不會缺字。
// adjustFontFallback: false＋fallback: []：不要讓這個字型自己多帶一個 Arial 後備擋在完整版前面
const notoSerifJPHome = localFont({
  src: [
    { path: "./fonts/noto-serif-jp-home-300.woff2", weight: "300", style: "normal" },
    { path: "./fonts/noto-serif-jp-home-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-serif-home",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+47,U+4C,U+4E,U+50,U+54,U+61,U+63,U+65-66,U+68-69,U+6C,U+6E-6F,U+72-75,U+B7,U+30A4,U+30A6-30A7,U+30D3,U+30EA,U+30F3,U+30FC,U+4E8B,U+4ECB,U+4F5C,U+5148,U+5DF1,U+6211,U+65B0,U+65BC,U+6700,U+7269,U+7D39,U+7D61,U+81EA,U+88FD,U+8A18,U+9023,U+95DC",
    },
  ],
});

export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${notoSerifJPHome.variable}`;

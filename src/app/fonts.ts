import { Geist, Geist_Mono, Noto_Serif_JP } from "next/font/google";
import localFont from "next/font/local";

// layout.tsx 跟 global-error.tsx 共用同一份宣告：兩邊各寫一次的話，Next 會產生兩份
// @font-face CSS，global-error 那份每頁都被 preload 卻用不到（Noto Serif JP 一份就 280KB），
// console 會出現「preloaded but not used」警告。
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

// 只載 300／400（2026-11-29）：CJK 字型 Google 切成一百多片，每個字重每片一條 @font-face，三個字重是 373 條、284KB 的 CSS，
// 而且這份 CSS 會擋住每一頁的第一次繪製（手機 Fast 4G 實測要 1.2～1.4 秒）。實際掃過 16 頁正式站，襯線字只有 300、400，
// 500 從來沒用到——拿掉省三分之一。要加粗的襯線字之前，先確認真的需要再加回來
const notoSerifJP = Noto_Serif_JP({
  variable: "--font-serif-google",
  subsets: ["latin"],
  weight: ["300", "400"],
  display: "swap",
});


// 首頁襯線體用到的 43 個字（TODO Q18，2026-11-29）：Google 的 Noto Serif JP 被切成 124 片，首頁那 43 個字散在 12 片裡，手機一開首頁就下載約 330KB；
// 這裡只放那 43 個字的 300／400 兩個字重（各約 7KB，scripts/build-serif-subset.py 產生），unicode-range 只涵蓋這 43 個字。
// 其他字（別頁的標題、之後新增的字）不在範圍內，瀏覽器會往後找上面那個 Google 版，所以不會缺字。
// adjustFontFallback: false＋fallback: []：不要讓這個字型自己多帶一個 Arial 後備擋在 Google 版前面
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

export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${notoSerifJP.variable} ${notoSerifJPHome.variable}`;

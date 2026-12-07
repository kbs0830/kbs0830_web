// Server Component：文字在 server 產生，進場淡入是純 CSS（globals.css .enter-up），
// HTML 一到就開始播、不必等 hydration。需要瀏覽器的只有 3D 背景、打字效果、磁吸按鈕。
import type { CSSProperties } from "react";
import Link from "next/link";
import { homeTools } from "@/lib/site/home-tools";
import { TOOL_PAGES } from "@/lib/site/site-map";
import { getAllPosts } from "@/lib/content/blog";
import { getAllPostsEn } from "@/lib/content/blog-en";
import Magnetic from "@/components/ui/Magnetic";
import Underline, { underlineLinkClass } from "@/components/ui/Underline";
import HeroBackground from "@/components/sections/HeroBackground";
import HeroSky from "@/components/sections/HeroSky";
import Typewriter from "@/components/sections/Typewriter";
import HeroNameScramble from "@/components/sections/HeroNameScramble";
import { HOME_WIDTH } from "@/components/layout/home-width";
import type { Locale } from "@/lib/i18n/config";

// 進場節奏（2026-12-07 A1，首頁 10 秒內離開 49%）：整組壓在約 0.5 秒內開始出現。
// 只用現有的 fade-in＋Y 位移與 --ease-ma；h1 是 LCP，維持 0 延遲、0.3 秒淡入。後面幾行（按鈕、熱門工具［僅桌機］、Scroll）淡入縮成 0.5 秒，動畫類型不變
const enter = (delay: number, duration?: number) =>
  ({ "--enter-delay": `${delay}s`, ...(duration ? { "--enter-duration": `${duration}s` } : {}) }) as CSSProperties;

// A2（2026-12-07）：手機 Hero 只有 82svh（sm 以上照舊 100svh），第一屏底部露出下一區的標題，提示「下面還有」。
// 矮螢幕（高 < 720px，例 iPhone SE 375×667）內容本身就接近 82svh，下留白（pb-8→4）跟標語下面、按鈕、工具列上的間距收一點，不然下一區整個被擠到第一屏外。
// ⚠️ 上留白不能收：首頁左上角有 HeroSky 的「高雄 28°…」天氣小字（y≈88），pt-20 時它跟「高雄・福岡」那行疊在一起（2026-12-07 第一版踩到，SE 截圖才看出來）；
// 反而加到 6.5rem（兩行之間留一點氣），用名字下面 mb-5→3 補回去
// 熱門工具的細框小標籤（A3；第二批 #2：觸控高度 ≥ 44px；這一列只有桌機顯示，手機已拿掉）
const toolTag = "inline-flex items-center min-h-11 px-3 border border-(--border) rounded-sm hover:border-(--accent) hover:text-(--accent) transition-colors";

const SUBTITLE_TEXT = "学生開発者  ·  AI × Web";
// 英文首頁（/en，2026-12-01 雙語版）
const SUBTITLE_TEXT_EN = "Student Developer  ·  AI × Web";

// 2026-11-24 手機版封面（使用者：「封面專門為手機版改良，畢竟第一印象」）——640px 以下才套用，桌機不動：
//   - 名字一行、字級跟著螢幕寬度（14vw，最大 4rem）：剛好撐滿版面寬度又不換行
//     （同一天先做過「PINGWEI / LI」兩行，使用者不喜歡斷行）
//   - 片假名讀音「リー ビンウェイ」（使用者要的；不是漢字本名，不違反「頁面不顯示中文本名」）：
//     2026-11-25 改成直書，貼在右側邊緣（像日本海報、書背），使用者選的創意 1
//   - （2026-11-29 拿掉）按鈕上方原本有一行「高雄 ⇄ 福岡」兩地時刻（創意 2）：首頁同一組時刻出現三次（封面、連絡先航線、頁尾），
//     封面上方已經有「高雄・福岡」地名、直書片假名、天氣列，小字太多分散對名字跟按鈕的注意。航線是連絡先的主題，留那裡
//   ⚠️ 使用者：「桌機版不用改，只要手機版特調」——這裡的改動全部只在 640px 以下，sm: 以上維持原樣
//   - 文字區塊在導覽列跟按鈕之間垂直置中；按鈕移到螢幕下方（拇指好按），兩顆並排的實心按鈕
//   - 手機不放「SCROLL」提示：底部的按鈕就是下一步
// 英文版：h1（PINGWEI LI，LCP 元素）完全一樣；標語只留英文一行，按鈕、地點換英文。直書片假名是裝飾，照舊
export default function HeroSection({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja"; // 日文首頁（/ja，2026-12-02）：標語・ボタンだけ日本語。SUBTITLE_TEXT はもともと日本語なので共通
  const subtitle = en ? SUBTITLE_TEXT_EN : SUBTITLE_TEXT;
  const tools = homeTools(locale).slice(0, 3);
  // 數字佐證（第二批 #2，桌機第一屏）：從資料算、不寫死。筆記數往下取整到十位加「+」（每次多一篇不用改文案）；英文版只算有英文版的文章
  const toolCount = TOOL_PAGES.length;
  const noteCount = ja ? 0 : (en ? getAllPostsEn() : getAllPosts()).length;
  const notesRounded = Math.floor(noteCount / 10) * 10;
  const proof = ja
    ? `${toolCount} のツール`
    : en
      ? `${toolCount} tools${notesRounded > 0 ? ` · ${notesRounded}+ notes` : ""}`
      : `${toolCount} 個工具${notesRounded > 0 ? `・${notesRounded}+ 篇筆記` : ""}`;
  return (
    // 桌機高度（第二批 #2）：min(100svh, 52rem)＝1440×900 約 832px，第一屏底部露出下一區（精選作品）的頂端，暗示「下面還有」；矮螢幕（< 832px 高）照舊整屏
    <section id="top" className="relative min-h-[82svh] sm:min-h-[min(100svh,52rem)] flex flex-col justify-center overflow-hidden">
      <HeroSky />
      <HeroBackground />
      <HeroNameScramble />

      {/* hero-parallax：往下捲時文字往上飄、慢慢淡出（globals.css，CSS scroll-driven，只有桌機） */}
      <div className={`hero-parallax relative z-10 w-full ${HOME_WIDTH} mx-auto px-6 flex-1 flex flex-col pt-24 pb-8 max-sm:[@media(height<720px)]:pt-[6.5rem] max-sm:[@media(height<720px)]:pb-4 sm:flex-none sm:block sm:py-32`}>
        {/* 桌機置中（2026-11-26 使用者：「這個要在中間阿!」）：右邊的網格球拿掉之後，靠左的文字右邊空一大片、重心偏掉。
            手機維持靠左：右側有直書片假名。字距拉寬的那幾行補同樣寬的 pl：最後一個字後面也有字距，不補的話置中會偏左半格 */}
        <div className="relative flex-1 flex flex-col justify-center sm:block sm:text-center">
        {/* 手機：直書片假名，貼在右側邊緣、跟文字區塊垂直置中（名字最寬到 14vw×約 5.7 ≈ 80% 螢幕寬，不會疊到） */}
        <span
          lang="ja"
          className="enter-fade sm:hidden absolute -right-2 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] text-xs tracking-[0.6em] text-(--muted) font-serif"
          style={enter(0.3)}
        >
          リー ビンウェイ
        </span>
        <p className="enter-up text-xs 3xl:text-sm tracking-[0.2em] sm:tracking-[0.35em] sm:pl-[0.35em] text-(--muted) mb-6 3xl:mb-8 uppercase font-mono max-sm:[word-spacing:-0.55em]" style={enter(0.05)}>
          {en ? "Kaohsiung · Fukuoka" : ja ? "高雄・福岡" : <>高雄・福岡 &nbsp;/&nbsp; Kaohsiung · Fukuoka</>}
        </p>

        {/* LCP（TODO Q3，2026-11-29）：名字不延遲進場——原本 0.25s 延遲＋0.8s 淡入，瀏覽器要等它「看得見」才算 LCP，手機實測白白多約 1 秒；而且 LCP 要等淡入跑完才記，所以淡入也縮成 0.3 秒（其他行維持 0.8 秒） */}
        {/* data-scramble="hover"：桌機滑鼠移上去時解碼一次（HeroNameScramble）。不在載入時播——這是 LCP 元素 */}
        <h1
          data-scramble="hover"
          className="enter-up whitespace-nowrap text-[min(14vw,4rem)] leading-[1.05] sm:text-6xl sm:leading-[1.1] lg:text-7xl 3xl:text-8xl 4xl:text-[7rem] font-light tracking-[0.04em] sm:pl-[0.04em] text-(--text) mb-5 max-sm:[@media(height<720px)]:mb-3 sm:mb-4"
          style={{ ...enter(0), "--enter-duration": "0.3s" } as CSSProperties}
        >
          PINGWEI LI
        </h1>


        <p
          className="enter-up text-sm sm:text-base 3xl:text-lg font-light text-(--accent) tracking-[0.12em] sm:tracking-[0.25em] sm:pl-[0.25em] mb-6 max-sm:[@media(height<720px)]:mb-4 sm:mb-8 3xl:mb-10 min-h-[1.5em] font-mono"
          style={enter(0.1)}
        >
          {/* 螢幕閱讀器讀完整文字、不逐字念。<p> 不能放 aria-label（axe：aria-prohibited-attr），改用隱藏文字 */}
          <span className="sr-only">{subtitle}</span>
          <span aria-hidden>
            <Typewriter text={subtitle} />
          </span>
        </p>

        {/* 手機：一條短的強調色細線隔開名字跟標語（日式的「間」） */}
        <span aria-hidden className="enter-up sm:hidden block w-8 h-px bg-(--accent) mb-6 max-sm:[@media(height<720px)]:mb-4" style={enter(0.15)} />

        {/* 手機 pr-6：右側有直書片假名，標語剛好一行會貼上去；break-keep 讓中文只在標點換行（balance 會斷在「從／畫面」中間） */}
        {en || ja ? (
          <p className="enter-up text-lg sm:text-xl 3xl:text-2xl font-light text-(--text) sm:text-(--muted) max-w-lg 3xl:max-w-2xl sm:mx-auto leading-relaxed text-balance sm:mb-12 3xl:mb-16 pr-6 sm:pr-0" style={enter(0.2)}>
            {ja ? "小さくても完結したシステムを、画面からサーバーまで。" : "Small, complete systems — from the screen down to the server."}
          </p>
        ) : (
          <>
            <p className="enter-up text-lg sm:text-xl 3xl:text-2xl font-light text-(--text) sm:text-(--muted) max-w-lg 3xl:max-w-2xl sm:mx-auto leading-relaxed text-balance break-keep mb-2 sm:mb-3 pr-6 sm:pr-0" style={enter(0.2)}>
              做小而完整的系統，從畫面一路到伺服器。
            </p>

            <p className="enter-up text-sm sm:text-base 3xl:text-lg font-light text-(--muted) max-w-lg 3xl:max-w-2xl sm:mx-auto leading-relaxed text-balance sm:mb-12 3xl:mb-16 pr-6 sm:pr-0" style={enter(0.25)}>
              Small, complete systems — from the screen down to the server.
            </p>
          </>
        )}
        </div>

        {/* 手機：螢幕下方兩顆並排的按鈕（拇指範圍、高 48px） */}
        <div className="enter-up sm:hidden mt-10 max-sm:[@media(height<720px)]:mt-6" style={enter(0.35, 0.5)}>
          <div className="grid grid-cols-2 gap-3">
          <a href="#portfolio" className="flex items-center justify-center h-12 rounded-sm bg-(--accent) text-(--bg) text-[15px] font-light tracking-wide">
            {ja ? "作品を見る" : en ? "View work" : "查看作品"}
          </a>
          <a href="#contact" className="flex items-center justify-center h-12 rounded-sm border border-(--border) bg-(--bg) text-(--text) text-[15px] font-light tracking-wide">
            {ja ? "連絡する" : en ? "Contact" : "聯絡我"}
          </a>
          </div>
        </div>

        <div className="enter-up hidden sm:flex flex-row gap-10 items-center justify-center" style={enter(0.35, 0.5)}>
          <Magnetic>
            <a href="#portfolio" className={`${underlineLinkClass} 3xl:text-base text-(--text)`}>
              {ja ? "作品を見る" : en ? "View Work" : "查看作品 · View Work"}
              <Underline />
            </a>
          </Magnetic>
          <Magnetic>
            <a href="#contact" className={`${underlineLinkClass} 3xl:text-base text-(--muted) hover:text-(--text)`}>
              {ja ? "連絡する" : en ? "Contact" : "聯絡我 · Contact"}
              <Underline />
            </a>
          </Magnetic>
        </div>

        {/* 熱門工具一列（流量主要來自工具頁，第一屏就要有入口）：排序＝/tools 近 30 天最常用（lib/site/home-tools.ts），不加區塊。
            2026-12-07 A3：上面一條細線跟按鈕隔開；每個工具是細框小標籤（border＋rounded-sm，hover 只換 --accent，不加色塊）、字改正文色（原本 --muted 太淡）。
            觸控高度桌機 44px。**手機（< 640px）整列拿掉**（2026-12-07 使用者：「手機版首頁把熱門工具拿掉，首頁就是門面要好看」）：手機第一屏只留名字、標語、兩顆按鈕；
            工具入口在往下兩個區塊的 HomeTools（#home-tools），選單也有「工具」。data-track 讓匿名使用數據記到點擊（hero-tool-1～3、hero-tools-all，不能改名） */}
        {tools.length > 0 && (
          <div className="enter-up hidden sm:flex mt-8 pt-5 border-t border-(--border) w-full max-w-xl sm:mx-auto flex-wrap items-center sm:justify-center gap-x-2 gap-y-2 text-xs font-light text-(--text)" style={enter(0.45, 0.5)}>
            <span className="mr-1 font-mono tracking-wide text-(--muted)">{ja ? "よく使う" : en ? "Popular" : "熱門工具"}</span>
            {tools.map((t, i) => (
              <Link key={t.href} href={t.href} data-track={`hero-tool-${i + 1}`} className={toolTag}>
                {t.name}
              </Link>
            ))}
            <Link href={ja ? "/ja/tools" : en ? "/en/tools" : "/tools"} data-track="hero-tools-all" className={`${toolTag} font-mono`}>
              {ja ? "すべて →" : en ? "All →" : "全部 →"}
            </Link>
          </div>
        )}
        {/* 桌機才有：手機第一屏要讓位給下一區標題。字小、muted、不加框——只是佐證，不是第三個按鈕 */}
        <p className="enter-up hidden sm:block mt-8 text-center text-xs font-mono tracking-[0.15em] text-(--muted)" style={enter(0.5, 0.5)}>
          {proof}
        </p>
      </div>

      <div
        className="enter-fade absolute bottom-10 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center gap-2 text-(--muted)"
        style={enter(0.5, 0.5)}
        aria-hidden
      >
        <span className="text-[10px] tracking-[0.4em] uppercase font-mono opacity-60">Scroll</span>
        {/* 一顆小光點沿著細線往下滑（globals.css .scroll-cue） */}
        <div className="relative w-[1px] h-12 bg-(--border) overflow-hidden">
          <span className="scroll-cue absolute left-0 top-0 w-[1px] h-4 bg-(--accent)" />
        </div>
      </div>
    </section>
  );
}

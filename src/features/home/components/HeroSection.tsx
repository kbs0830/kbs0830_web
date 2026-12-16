// Server Component：文字在 server 產生，進場淡入是純 CSS（globals.css .enter-up），
// HTML 一到就開始播、不必等 hydration。需要瀏覽器的只有 3D 背景、打字效果、磁吸按鈕。
import type { CSSProperties } from "react";
import HeroBackground from "@/features/home/components/HeroBackground";
import HeroSky from "@/features/home/components/HeroSky";
import Typewriter from "@/features/home/components/Typewriter";
import HeroNameScramble from "@/features/home/components/HeroNameScramble";
import HeroScrollHint from "@/features/home/components/HeroScrollHint";
import Mascot from "@/shared/ui/Mascot";
import HeroMarketBar from "@/features/home/components/HeroMarketBar";
import HeroEvidence, { HeroEntries, HeroLivePanel } from "@/features/home/components/HeroEvidence";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";

// 進場節奏（2026-12-07 A1，首頁 10 秒內離開 49%）：整組壓在約 0.5 秒內開始出現。
// 只用現有的 fade-in＋Y 位移與 --ease-ma；h1 是 LCP，維持 0 延遲、0.3 秒淡入。後面幾行（按鈕、證據列［平板 md 以上，2026-12-08 取代熱門工具列］、Scroll）淡入縮成 0.5 秒，動畫類型不變
const enter = (delay: number, duration?: number) =>
  ({ "--enter-delay": `${delay}s`, ...(duration ? { "--enter-duration": `${duration}s` } : {}) }) as CSSProperties;

// 手機高度（2026-12-08 晚上，使用者在 A21s 看完：「我想要第一頁大一點，畢竟他是門面，這樣有點擠不覺得嗎」）：
// 撐滿第一屏（min-h-svh；頁首是疊在 Hero 上面的，不用扣），第一屏只有 Hero。整組字在「頁首 80px 以下、按鈕以上」
// 的範圍垂直置中；按鈕 2026-12-09 改貼第一屏底部（底部留 112px 給捲動提示），拇指好按；副標、標語放大一級、按鈕 48→52px。
// 間距照 Gemini 第一輪建議分層：「地點・名字・副標」是一組身分識別維持緊；「副標 → 標語 → 按鈕」拉開（32、48px）。
// 底部捲動暗示：一條 32px 細線裡一顆強調色光點慢慢往下滑（跟桌機同一個 .scroll-cue；prefers-reduced-motion 時全站動畫歸零、光點停在線頂）。
// 手機不放「SCROLL」字、線比桌機（48px）短：整組只占底部約 64px（Gemini：照搬桌機的字＋長線在手機上太佔高度）。
// 手機的底軌用 --muted 30%（桌機照舊 --border）：Gemini 第二輪看淺色截圖，光點滑走的空檔 --border 細線幾乎看不見。
// 同一天下午的上一版（第二輪「手機 Hero 收緊」，第一屏底部露出 01 WORK）被這次推翻。
// 2026-12-14 中午曾改成「露出下一區」（Hero 100svh − 11rem），使用者看過正式站後：「我的主頁要滿版(手機板)，不要露出下一個01-work」
//   → 同一天傍晚改回滿版（min-h-svh）。保留：底部細線換成按鈕下方置中的「往下滑」＋小箭頭（HeroScrollHint）、標語到按鈕空檔收小。平板、桌機不動
// 天氣小字（HeroSky）手機拿掉了，上留白不用為它讓位。矮螢幕（高 < 720px，例 iPhone SE 375×667）間距照舊收一點。
// 桌機（2026-12-08，使用者：「靠左對齊好像不錯！」）：整塊靠左、對齊導覽列 logo 跟下面各區塊的小標；
// 原本的熱門工具列＋「36 個工具・90+ 篇筆記」換成一行即時證據列（HeroEvidence，lg 以上）。工具入口在 03 Tools 區塊跟導覽列
// 桌機 xl（≥1280）以上（2026-12-10，使用者在 2K 上看：「電腦的首頁也太醜了吧」，三家討論後選「右側即時面板＋滿版四角框架」）：
//   - 7:5 兩欄：左邊照舊（地點、名字、副標、標語、按鈕），右邊「即時狀態」面板（HeroLivePanel）取代那一行證據列，
//     份量來自真資料（雷達架數、作品數）而不是裝飾；面板頂緣對齊 h1 頂緣，月亮在它上方
//   - 四角框架：左下天氣（HeroSky）、右下 SCROLL 跟導覽列的 logo／選單同一條邊（40px，3xl 64px）
//   - xl 以下（含手機、平板）完全照舊
//   - 2026-12-14 八方討論（H6「左右欄間隙約 285px 可縮」）：欄距 xl 56→40px、3xl 96→64px（2560 為 80px），右欄面板加寬填滿右欄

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
//   - 兩顆並排的實心按鈕（2026-11-24 原本推到螢幕下方拇指好按；2026-12-08 接在標語下面、跟字一起垂直置中）
//   - 「SCROLL」提示：2026-12-08 晚上 Hero 撐滿第一屏後手機也放（原本「按鈕就是下一步」所以不放）
// 英文版：h1（PINGWEI LI，LCP 元素）完全一樣；標語只留英文一行，按鈕、地點換英文。直書片假名是裝飾，照舊
export default function HeroSection({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja"; // 日文首頁（/ja，2026-12-02）：標語・ボタンだけ日本語。SUBTITLE_TEXT はもともと日本語なので共通
  const subtitle = en ? SUBTITLE_TEXT_EN : SUBTITLE_TEXT;
  return (
    // 平板高度（第二批 #2）：min(100svh, 52rem)，第一屏底部露出下一區（精選作品）的頂端，暗示「下面還有」；矮螢幕（< 832px 高）照舊整屏
    // 桌機 lg（≥1024）以上（2026-12-14，使用者：「電腦版首頁第一面應該要滿版，要有面子！」）：撐滿一整個視窗高（min-h-svh），
    // 不再露出下一區的標題；往下捲的暗示交給右下 SCROLL＋左下天氣（四角框架）。手機、平板照舊
    <section id="top" data-home-scale className="relative min-h-svh sm:min-h-[min(100svh,52rem)] lg:min-h-svh flex flex-col justify-center overflow-hidden">
      <HeroSky />
      <HeroBackground />
      <HeroNameScramble />

      {/* hero-parallax：往下捲時文字往上飄、慢慢淡出（globals.css，CSS scroll-driven，只有桌機） */}
      <div className={`hero-parallax relative z-10 w-full ${HOME_WIDTH} mx-auto px-6 flex-1 flex flex-col justify-center pt-20 pb-6 sm:flex-none sm:block sm:py-32 lg:flex-1 lg:flex lg:flex-col lg:justify-center lg:pt-28 lg:pb-12 xl:grid xl:content-center xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-x-10 3xl:gap-x-16 xl:items-start`}>
        {/* 桌機靠左（2026-12-08 首頁大改版第二輪，使用者看過置中／靠左模擬圖選靠左；2026-11-26 曾改成置中「這個要在中間阿!」，那時右邊空一大片——
            這次右邊有 3D 八面體（HeroScene Structures 移到右側）跟留白平衡，下面多了證據列）。手機本來就靠左：右側有直書片假名 */}
        {/* 手機（2026-12-09，使用者：「查看作品／聯絡我可以低一點吧」）：字這組 flex-1 在上面的空間垂直置中、按鈕被推到底部（捲動提示上面），拇指好按 */}
        <div className="relative xl:col-start-1 xl:row-start-1">
        {/* 手機：直書片假名，貼在右側邊緣、跟文字區塊垂直置中（名字最寬到 14vw×約 5.7 ≈ 80% 螢幕寬，不會疊到） */}
        <span
          lang="ja"
          className="enter-fade sm:hidden absolute -right-2 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] text-xs tracking-[0.6em] text-(--muted) font-serif"
          style={enter(0.3)}
        >
          リー ビンウェイ
        </span>
        <p className="enter-up text-xs 3xl:text-sm tracking-[0.2em] sm:tracking-[0.35em] text-(--muted) mb-6 3xl:mb-8 uppercase font-mono max-sm:[word-spacing:-0.55em]" style={enter(0.05)}>
          {en ? "Kaohsiung · Fukuoka" : ja ? "高雄・福岡" : <>高雄・福岡 &nbsp;/&nbsp; Kaohsiung · Fukuoka</>}
        </p>

        {/* LCP（TODO Q3，2026-11-29）：名字不延遲進場——原本 0.25s 延遲＋0.8s 淡入，瀏覽器要等它「看得見」才算 LCP，手機實測白白多約 1 秒；而且 LCP 要等淡入跑完才記，所以淡入也縮成 0.3 秒（其他行維持 0.8 秒） */}
        {/* data-scramble="hover"：桌機滑鼠移上去時解碼一次（HeroNameScramble）。不在載入時播——這是 LCP 元素 */}
        {/* 桌機字級（2026-12-14 滿版第一屏）：xl 96px、3xl 120px（1920）、4xl 8rem（2560＝160px）。「PINGWEI LI」約 5.4em 寬，
            左欄（7fr）最窄處：xl 611px、3xl 700px、4xl 875px（2400），都放得下、不換行（whitespace-nowrap） */}
        <h1
          data-scramble="hover"
          className="enter-up whitespace-nowrap text-[min(14vw,4rem)] leading-[1.05] sm:text-6xl sm:leading-[1.1] lg:text-7xl xl:text-8xl 3xl:text-[7.5rem] 4xl:text-[8rem] font-light tracking-[0.04em] text-(--text) mb-5 max-sm:[@media(height<720px)]:mb-3 sm:mb-4"
          style={{ ...enter(0), "--enter-duration": "0.3s" } as CSSProperties}
        >
          PINGWEI LI
        </h1>


        <p
          className="enter-up text-[0.9375rem] sm:text-base 3xl:text-lg font-light text-(--accent) tracking-[0.12em] sm:tracking-[0.25em] mb-8 max-sm:[@media(height<720px)]:mb-5 sm:mb-8 3xl:mb-10 min-h-[1.5em] font-mono"
          style={enter(0.1)}
        >
          {/* 螢幕閱讀器讀完整文字、不逐字念。<p> 不能放 aria-label（axe：aria-prohibited-attr），改用隱藏文字 */}
          <span className="sr-only">{subtitle}</span>
          <span aria-hidden>
            <Typewriter text={subtitle} />
          </span>
        </p>

        {/* 手機：一條短的強調色細線隔開名字跟標語（日式的「間」） */}
        <span aria-hidden className="enter-up sm:hidden block w-8 h-px bg-(--accent) mb-8 max-sm:[@media(height<720px)]:mb-5" style={enter(0.15)} />

        {/* 手機 pr-6：右側有直書片假名，標語剛好一行會貼上去；break-keep 讓中文只在標點換行（balance 會斷在「從／畫面」中間） */}
        {en || ja ? (
          <p className="enter-up text-xl 3xl:text-2xl font-light text-(--text) sm:text-(--muted) max-w-lg sm:max-w-xl 3xl:max-w-2xl leading-relaxed text-balance sm:mb-12 3xl:mb-16 pr-6 sm:pr-0" style={enter(0.2)}>
            {ja ? "小さくても完結したシステムを、画面からサーバーまで。" : "Small, complete systems, from the screen down to the server."}
          </p>
        ) : (
          <>
            <p className="enter-up text-xl 3xl:text-2xl font-light text-(--text) sm:text-(--muted) max-w-lg sm:max-w-xl 3xl:max-w-2xl leading-relaxed text-balance break-keep mb-2 sm:mb-3 pr-6 sm:pr-0" style={enter(0.2)}>
              做小而完整的系統，從畫面一路到伺服器。
            </p>

            <p className="enter-up text-[0.9375rem] sm:text-base 3xl:text-lg font-light text-(--muted) max-w-lg sm:max-w-xl 3xl:max-w-2xl leading-relaxed text-balance sm:mb-12 3xl:mb-16 pr-6 sm:pr-0" style={enter(0.25)}>
              Small, complete systems, from the screen down to the server.
            </p>
          </>
        )}
        </div>

        {/* 手機：兩顆並排的按鈕（高 52px），在第一屏底部（上面那組 flex-1 把它推下來；mt 是跟字之間的最小間距） */}
        {/* 2026-12-14（使用者：「有的時候根本不知道可以下滑」）：標語到按鈕的空檔收一半（390 原本 157px → 80；高 < 800 原本 107 → 48），按鈕不再被推到第一屏底 */}
        <div className="enter-up sm:hidden mt-12 max-sm:[@media(height<800px)]:mt-8" style={enter(0.35, 0.5)}>
          <div className="grid grid-cols-2 gap-3">
          <a href="#portfolio" className="flex items-center justify-center h-13 rounded-sm bg-(--accent) text-(--bg) text-[0.9375rem] font-light tracking-wide">
            {ja ? "作品を見る" : en ? "View work" : "查看作品"}
          </a>
          <a href="#contact" className="flex items-center justify-center h-13 rounded-sm border border-(--border) bg-(--bg) text-(--text) text-[0.9375rem] font-light tracking-wide">
            {ja ? "連絡する" : en ? "Contact" : "聯絡我"}
          </a>
          </div>
        </div>

        {/* 手機：按鈕正下方的「往下滑」（不貼螢幕底邊，不會被瀏覽器工具列擋到） */}
        <div className="enter-fade sm:hidden max-sm:order-2" style={enter(0.5, 0.5)}>
          <HeroScrollHint locale={locale} />
        </div>

        {/* 平板、桌機的兩顆按鈕（2026-12-14，使用者看桌機深色截圖：「查看作品聯絡我可以稍微顯眼點」）：
            原本是細底線文字（Underline＋Magnetic 磁吸），改成跟手機同一套——主按鈕實心 --accent、次按鈕外框，高 48px。
            hover 只換顏色（transition-colors），不位移、不磁吸（設計系統「不跳不彈」）。h1 在上面、不受影響 */}
        <div className="enter-up hidden sm:flex flex-row gap-4 3xl:gap-5 items-center xl:col-start-1 xl:row-start-2" style={enter(0.35, 0.5)}>
          <a
            href="#portfolio"
            data-track="hero-cta-work"
            className="inline-flex items-center justify-center h-12 3xl:h-14 px-7 3xl:px-9 rounded-sm bg-(--accent) border border-(--accent) text-(--bg) text-sm 3xl:text-base font-light tracking-wide hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            {ja ? "作品を見る" : en ? "View work" : "查看作品"}
          </a>
          <a
            href="#contact"
            data-track="hero-cta-contact"
            className="inline-flex items-center justify-center h-12 3xl:h-14 px-7 3xl:px-9 rounded-sm border border-(--field-border) bg-(--bg)/60 text-(--text) text-sm 3xl:text-base font-light tracking-wide hover:border-(--accent) hover:text-(--accent) transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            {ja ? "連絡する" : en ? "Contact" : "聯絡我"}
          </a>
        </div>

        {/* 即時行情列（2026-12-14，使用者：「股票的東西可以在首頁!第一頁!資料要最新的!!!」）。
            手機（按鈕 → 行情 → 往下滑，用 order 排）、平板、lg：在左欄按鈕下面，位置不動。
            xl 以上（2026-12-14 使用者：行情列右移）：跟「即時狀態」面板包進同一個右欄（xl:flex-col），行情列在面板正下方、寬度跟面板一樣；
            < xl 時這層是 display:contents，不影響原本的排版。client 小島，首頁維持靜態 */}
        <div className="contents xl:flex xl:flex-col xl:items-end xl:col-start-2 xl:row-start-1 xl:row-span-2">
          <HeroLivePanel locale={locale} style={enter(0.45, 0.5)} />
          <div className="max-sm:order-1 xl:order-none xl:w-full xl:max-w-[28rem] 3xl:max-w-[36rem]">
            <HeroMarketBar locale={locale} style={enter(0.4, 0.5)} />
          </div>
        </div>

        {/* 即時證據列（2026-12-08）：平板（md）以上、按鈕下面一行（md 兩格、lg 三格）；Suspense 串流、固定一行高不跳版。h1 在它前面、早就畫好，不受影響 */}
        {/* xl 以上換成右欄的面板（證據列自己 xl:hidden） */}
        <HeroEvidence locale={locale} style={enter(0.45, 0.5)} />
      </div>

      {/* lg 以上：第一屏底部 6 格入口列（2026-12-14 八方討論共識 2）。上面那塊 flex-1 撐開、內容在剩下的高度裡垂直置中，
          入口列貼在第一屏底部（下面留 96px 給左下天氣、右下 SCROLL） */}
      <HeroEntries locale={locale} style={enter(0.4, 0.5)} />

      <div
        className="enter-fade max-sm:hidden absolute bottom-8 sm:bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-(--muted) lg:left-auto lg:right-8 xl:right-10 3xl:right-16 lg:translate-x-0 lg:flex-row lg:items-end lg:gap-3"
        style={enter(0.5, 0.5)}
        aria-hidden
        data-scroll-cue
      >
        <span className="max-sm:hidden text-[0.75rem] 3xl:text-[0.8125rem] tracking-[0.4em] uppercase font-mono opacity-60 3xl:opacity-80">Scroll</span>
        {/* 一顆小光點沿著細線往下滑（globals.css .scroll-cue）。lg 以上整組移到右下角（四角框架；2026-12-14 從 xl 提前到 lg：置中的話會壓到第一屏底部的入口列），字在線的左邊、底部跟左下的天氣對齊 */}
        <div className="relative w-[1px] h-8 sm:h-12 bg-(--border) max-sm:bg-(--muted)/30 overflow-hidden">
          <span className="scroll-cue absolute left-0 top-0 w-[1px] h-4 bg-(--accent)" />
        </div>
      </div>

      {/* 吉祥物ピコ（2026-12-16 使用者：「讓ピコ在首頁也出現」）：右下角常駐一小隻，呼吸＋眨眼（.mascot）。
          跟 SCROLL 同一組進場時間（桌機全部 0.6 秒內到位，e2e/home-layout 量）。絕對定位、不佔版面（h1 是 LCP，不能被推動）；pointer-events-none，Hero 的滑鼠互動不碰它。
          手機在右下角（「往下滑」置中，不會擋到）；lg 以上站在右下 SCROLL 的正上方（入口列右邊的空位） */}
      <div
        aria-hidden
        className="enter-fade pointer-events-none absolute z-10 right-6 bottom-4 sm:bottom-8 lg:right-8 xl:right-10 3xl:right-16 lg:bottom-[6.5rem]"
        style={enter(0.5, 0.5)}
      >
        <Mascot size={40} className="block w-10 lg:w-14 3xl:w-16" />
      </div>
    </section>
  );
}

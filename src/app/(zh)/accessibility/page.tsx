import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import DotList from "@/shared/ui/DotList";
import PolicyPage, { Code, In, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";

// 無障礙聲明（2026-11-29）。「目前怎麼做」每一項都對過程式：
//   axe 掃描 e2e/a11y.spec.ts＋a11y-sitemap.spec.ts（WCAG 2.0／2.1 A、AA，淺色＋深色，只擋 serious／critical；E2E 是獨立 workflow，不擋部署）、
//   跳到主要內容 layout.tsx、:focus-visible globals.css、<Modal> 原生 <dialog>、減少動態效果 globals.css＋canvas/HeroScene.tsx、
//   lang="ja"／"en" 標示、頁尾點擊範圍 24px（SiteFooter，TODO M12）、旅行地球 role=img＋清單（TravelGlobe）、圖表 role=img＋摘要（ui/StatCharts）。
// 「已知的限制」也是實際查到的：首頁單鍵快捷鍵（layout/KeyboardShortcuts，沒有關閉開關，WCAG 2.1.4）、長條圖細項只在 <title> 提示裡。
// 修好其中一項就從限制裡拿掉。
export const metadata: Metadata = withShare({
  title: `無障礙聲明 · Accessibility — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站的無障礙做法：以 WCAG 2.1 AA 為目標，每次更新自動掃描；支援鍵盤、減少動態效果、深色模式，並列出目前已知的限制與回報方式。`,
  alternates: { canonical: "/accessibility" },
});

const sections: PolicySection[] = [
  {
    id: "goal",
    zh: "目標",
    en: "Our goal",
    body: (
      <p>
        希望每個人都能順利使用這個網站：用滑鼠、鍵盤或螢幕閱讀器，習慣深色畫面、放大字體，或不想看到太多動畫。
        目標是符合 <strong className="font-normal">WCAG 2.1 AA</strong>（網頁內容無障礙指引）。這是目標，不是宣稱已經完全符合——下面也列了目前還沒做好的地方。
      </p>
    ),
  },
  {
    id: "in-place",
    zh: "目前怎麼做",
    en: "What's in place",
    body: (
      <BulletList
        items={[
          "自動檢查：每次網站更新，都會用 axe-core 自動掃描網站地圖上的頁面（新頁面加進網站地圖就會被掃），淺色、深色模式各掃一次；違反 WCAG 2.1 A／AA 的嚴重問題會讓測試失敗。",
          "鍵盤：每一頁第一次按 Tab 會出現「跳到主要內容」，不用先 Tab 過整排導覽；可以點的東西都有明顯的焦點外框；彈出視窗用瀏覽器原生的對話框，按 Esc 關閉。",
          "減少動態效果：系統開了「減少動態效果」時，進場淡入、捲動動畫都會停掉，首頁 3D 背景不轉、不跟著滑鼠動，流星、雨、櫻花也不會出現。",
          "深色模式：預設跟著系統，也可以用右上角的按鈕切換；淺色、深色兩套顏色都檢查過對比。",
          "語言：頁面標示為繁體中文，日文、英文的段落另外標示語言，螢幕閱讀器才會用對的發音讀。",
          "點擊範圍：頁尾這類小字連結，點擊範圍至少 24px 高（WCAG 2.2 的目標大小）。",
          "圖形的文字替代：旅行地球有可以用鍵盤選的地點清單；統計圖表有一句文字摘要；首頁的 3D 背景只是裝飾，內容都在文字裡。",
          "不靠 JavaScript：頁面在伺服器上就產生好，大部分內容不執行 JavaScript 也看得到。",
        ]}
      />
    ),
  },
  {
    id: "limitations",
    zh: "已知的限制",
    en: "Known limitations",
    body: (
      <>
        <BulletList
          items={[
            <>
              首頁有單一按鍵的快捷鍵（<Code>1</Code> <Code>2</Code> <Code>3</Code> 跳到區塊、<Code>G</Code> 開 GitHub、<Code>E</Code> 寫信、<Code>`</Code> 終端機、<Code>?</Code> 說明），目前<strong className="font-normal">沒有關閉的開關</strong>。
              在輸入框裡打字不會觸發，但用語音輸入或單鍵操作的輔助工具時可能會誤觸。
            </>,
            "統計、雷達的長條圖：每一根的數字只在滑鼠移上去時顯示，螢幕閱讀器只讀得到整張圖的摘要，讀不到細項。",
            "自動掃描只抓得到一部分問題（例如對比不足、缺少標籤）；實際用螢幕閱讀器操作的體驗，不一定每個地方都顧到。",
          ]}
        />
        <p>需要圖表裡的完整數字，或哪裡用不了，都可以寫信給我。</p>
      </>
    ),
  },
  {
    id: "feedback",
    zh: "回報問題",
    en: "Feedback",
    body: (
      <p>
        遇到看不到、按不到、讀不出來的地方，寫信到{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        ，告訴我是哪一頁、用什麼裝置跟輔助工具、發生了什麼事。中文、英文、日文都可以。會優先處理。
      </p>
    ),
  },
  {
    id: "tech",
    zh: "技術資訊",
    en: "Technical details",
    body: (
      <p>
        網站用 HTML、CSS、JavaScript 寫成（Next.js、React）。自動測試用的是 Chrome（Chromium）；Safari、Firefox 沒有自動測試，在這兩個瀏覽器遇到問題請告訴我。網站怎麼做的見 <In href="/colophon">本站構造</In>。
      </p>
    ),
  },
];

export default function AccessibilityPage() {
  return (
    <PolicyPage
      href="/accessibility"
      eyebrow="Accessibility"
      title={<DotList items={["無障礙聲明", "Accessibility"]} />}
      intro="這個網站以 WCAG 2.1 AA 為目標。下面寫實際做了什麼，也寫還沒做好的地方。"
      updated="2026-11-30"
      sections={sections}
    />
  );
}

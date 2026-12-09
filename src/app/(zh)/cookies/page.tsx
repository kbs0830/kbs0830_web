import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import type { ReactNode } from "react";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, In, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { OWNER_NAME } from "@/shared/site/site";

// Cookie 與本機儲存（2026-11-29）。下面的清單是 grep 整個 src 的 localStorage／sessionStorage 找出來的（2026-11-29 當下全部）：
//   theme（ThemeToggle、layout 的 inline script）、kbs-visited／kbs-session（VisitBeacon）、kbs-tab（live/Presence）、
//   hero-reported／hero-tier（HeroBackground）、fb:<slug>（PostFeedback）、n5-known（KanjiN5）、tool-favs（features/tool-catalog/components/FavButton）、
//   kbs-not-me（features/stats/lib/not-me.ts）、kbs-not-me-auto（admin/AutoNotMe）、live-reload-at（RadarLiveScreen，OBS 直播畫面）。
// 正式站回應沒有 Set-Cookie（2026-11-29 curl -sI 首頁、/blog 確認）。Service Worker 規則見 public/sw.js。
// ⚠️ 新增任何存在瀏覽器的東西，要加進這張表。
export const metadata: Metadata = withShare({
  title: `Cookie 與本機儲存 · Cookies — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站不設 cookie。這頁列出存在你瀏覽器裡的每一個設定（深色模式、來過沒、文章回饋、漢字進度）跟離線快取，以及怎麼清除。`,
  alternates: { canonical: "/cookies" },
});

type Item = { key: string; where: "localStorage" | "sessionStorage"; what: ReactNode; sent: string; life: string };

const VISITOR: Item[] = [
  { key: "theme", where: "localStorage", what: "深色或淺色模式（按過右上角的切換才會有；沒有就跟著系統）", sent: "不送出", life: "直到你清除" },
  { key: "kbs-visited", where: "localStorage", what: "這個瀏覽器來過。值固定是 1，不是識別碼；統計「新訪客」用", sent: "只送出「是不是新訪客」", life: "直到你清除" },
  { key: "kbs-session", where: "sessionStorage", what: "這個分頁這一次已經開始瀏覽了；統計「工作階段」用", sent: "只送出「是不是第一頁」", life: "關掉分頁就消失" },
  { key: "kbs-tab", where: "sessionStorage", what: "「現在在線人數」用的分頁隨機代碼", sent: "每 30 秒送出一次，伺服器只放記憶體、70 秒後忘記", life: "關掉分頁就消失" },
  { key: "hero-reported", where: "sessionStorage", what: "首頁 3D 背景的版本這個分頁回報過了，不要重複回報", sent: "不送出", life: "關掉分頁就消失" },
  { key: "hero-tier", where: "sessionStorage", what: "這個分頁的 3D 背景改用比較輕的版本（較新的版本太慢或失敗時）", sent: "不送出", life: "關掉分頁就消失" },
  { key: "fb:文章代號", where: "localStorage", what: "這篇文章的「有幫到你嗎？」已經回答過，不再問", sent: "不送出（回答本身只算次數）", life: "直到你清除" },
  { key: "n5-known", where: "localStorage", what: <>N5 漢字卡片裡標了「會了」的字（<In href="/tools/kanji-jp#n5">日文漢字的 N5 卡片</In>）</>, sent: "不送出", life: "直到你清除" },
  { key: "tool-favs", where: "localStorage", what: <>小工具總覽裡按星號收藏的工具網址（<In href="/tools">小工具</In>）</>, sent: "不送出", life: "直到你清除" },
];

const OWNER: Item[] = [
  { key: "kbs-not-me", where: "localStorage", what: "站長自己的裝置不計入統計", sent: "只送出「不要算我」", life: "直到清除" },
  { key: "kbs-not-me-auto", where: "sessionStorage", what: "進後台時自動打開上面那個開關，這個分頁做過了", sent: "不送出", life: "關掉分頁就消失" },
  { key: "live-reload-at", where: "sessionStorage", what: "雷達直播畫面（給直播軟體用的）上次自動重新整理的時間", sent: "不送出", life: "關掉分頁就消失" },
];

function StorageList({ items, label }: { items: Item[]; label: string }) {
  return (
    <ul aria-label={label} className="border-t border-(--border)">
      {items.map((it) => (
        <li key={it.key} className="py-4 border-b border-(--border)">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Code>{it.key}</Code>
            <span className="text-[11px] font-mono text-(--muted)">{it.where}</span>
          </p>
          <p className="mt-1.5">{it.what}</p>
          <p className="mt-1 text-xs text-(--muted) leading-relaxed">
            {it.sent} · {it.life}
          </p>
        </li>
      ))}
    </ul>
  );
}

const sections: PolicySection[] = [
  {
    id: "cookies",
    zh: "Cookie",
    en: "Cookies",
    body: (
      <>
        <p>
          這個網站<strong className="font-normal">自己不設任何 cookie</strong>：伺服器的回應裡沒有 <Code>Set-Cookie</Code>，網頁上的程式也不寫 cookie。所以這裡也沒有 cookie 同意橫幅。
        </p>
        <p>你可能還是會看到幾個 Cookie，都是 Cloudflare 設的、不是網站本身：</p>
        <BulletList
          items={[
            <>Cloudflare 判斷連線可疑、要你先通過安全檢查時，可能會存它自己的 cookie（例如 <Code>cf_clearance</Code>），讓你不用每頁都檢查一次。</>,
            <>站長登入後台時，Cloudflare 的登入服務會存登入狀態的 cookie（<Code>CF_Authorization</Code>）。一般訪客不會碰到。</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "storage",
    zh: "存在你瀏覽器裡的設定",
    en: "Local & session storage",
    body: (
      <>
        <p>
          為了記住你的設定，網站會用瀏覽器的本機儲存（<Code>localStorage</Code>：一直留著，直到你清除）跟分頁儲存（<Code>sessionStorage</Code>：關掉分頁就消失）。
          這些資料留在你的電腦或手機裡，<strong className="font-normal">網站伺服器讀不到</strong>；有送出東西的，下面每一項都寫了送了什麼。
        </p>
        <p>下面是目前全部的項目：</p>
        <StorageList items={VISITOR} label="一般訪客會有的項目" />
        <p className="pt-4">只有站長自己的裝置、或直播畫面才會有的：</p>
        <StorageList items={OWNER} label="只有站長會有的項目" />
        <p className="pt-2">
          <strong className="font-normal">匿名使用數據不會在你的瀏覽器裡存任何東西</strong>：捲動深度、按鈕次數、程式錯誤、停留時間的暫存只放在頁面的記憶體裡，換頁重載就清空，所以上面的清單沒有它；送出去的內容（沒有識別碼、只有每天的總數、保留 90 天）見 <In href="/privacy#usage">隱私權聲明</In>。
        </p>
        <p className="pt-2">
          瀏覽器擋掉本機儲存（例如部分無痕模式）時，網站照樣能用：深色模式改跟著系統、統計把你當成新訪客、文章回饋每次都會問一次。
        </p>
      </>
    ),
  },
  {
    id: "offline",
    zh: "離線快取（Service Worker）",
    en: "Offline cache",
    body: (
      <>
        <p>
          網站會在你的瀏覽器裡裝一個 Service Worker，讓<strong className="font-normal">讀過的文章在沒網路的時候也打得開</strong>：
        </p>
        <BulletList
          items={[
            "有網路時一律拿最新的版本，只有連不上（或 5 秒沒回應）才用上次存下來的那份。",
            "會存的：讀過的文章頁（最多 60 頁）、網站的程式與樣式檔、一張「目前離線」的說明頁。",
            <>不會存的：<Code>/api</Code>、<Code>/admin</Code>、<Code>/login</Code>、<Code>/go</Code> 跟其他網站的內容。</>,
            "存在瀏覽器的快取空間（Cache Storage），一樣不會送回網站。",
          ]}
        />
      </>
    ),
  },
  {
    id: "clear",
    zh: "怎麼清除",
    en: "How to clear",
    body: (
      <>
        <p>
          在瀏覽器的網站設定裡清除 <Code>kbs0830.com</Code> 的資料，上面所有項目（包括離線快取）會一起清掉：
        </p>
        <BulletList
          items={[
            "Chrome／Edge：網址列左邊的圖示 → 網站設定（Site settings）→ 刪除資料。",
            "Safari（iPhone）：設定 → Safari → 進階 → 網站資料 → 找到 kbs0830.com 刪除。",
            "Firefox：網址列左邊的鎖頭 → 清除 Cookie 與網站資料。",
          ]}
        />
        <p>
          完整的資料收集說明見 <In href="/privacy">隱私權聲明</In>。
        </p>
      </>
    ),
  },
];

export default function CookiesPage() {
  return (
    <PolicyPage
      href="/cookies"
      eyebrow="Cookies"
      title={<DotList items={["Cookie 與本機儲存", "Cookies"]} />}
      intro="網站自己不設 cookie。下面列出存在你瀏覽器裡的每一個東西：是什麼、會不會送出去、留多久。"
      updated="2026-12-04"
      sections={sections}
    />
  );
}

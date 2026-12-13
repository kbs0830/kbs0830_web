import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";

// 隱私權聲明（2026-11-29 第一版：Google OAuth 同意畫面（YouTube Analytics 授權）要求公開的隱私權政策網址；
// 同一天擴充成完整版：使用者「幫我做網站的隱私權聲明跟各種妳懂得那種很多文字的頁面」）。
// ⚠️ 每一句都要跟程式實際做的事一致，寫的時候對照過：
//   訪客統計 features/stats/lib/visit-detail.ts＋api/visitor-stats（只存彙總、120 天）、未過濾流量 scripts/lib/raw-traffic.js、
//   404 scripts/lib/not-found.js（35 天）、回應時間 scripts/lib/response-times.js（90 天）、請求 log scripts/server.js（5MB 輪替、含網址參數、不含 IP／UA）、
//   錯誤 features/ops/lib/server-errors.ts、Web Vitals api/web-vitals（每組 200 筆；元素選擇器每項 300 筆）、CSP api/csp-report、Hero 版本 api/hero-stats、
//   /ask features/ai/lib/ask-log.ts（90 天、2000 筆、先遮個資）、回饋 features/stats/lib/feedback.ts（365 天）、在線人數 features/stats/lib/presence.ts（只在記憶體）、
//   /go features/stats/lib/go-clicks.ts（120 天）、使用數據 api/events＋features/stats/lib/usage-events.ts（90 天，2026-12-04）、後台登入 features/admin/lib/login-log.ts、備份 scripts/backup.ps1、CSP 允許的外部網域 next.config.ts。
//   YouTube 那一節是 OAuth 審核要看的，改之前先確認 Google Cloud 同意畫面的設定。
export const metadata: Metadata = withShare({
  title: `隱私權聲明 · Privacy — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站收集什麼、存多久、不收集什麼：訪客統計只存彙總數字、不記 IP、不用 cookie；「問我」的提問保留 90 天；站長用 YouTube Analytics 唯讀讀取自己頻道的報表。`,
  alternates: { canonical: "/privacy" },
});

const mail = (
  <a href={`mailto:${EMAIL}`} className={textLink}>
    {EMAIL}
  </a>
);

const sections: PolicySection[] = [
  {
    id: "who",
    zh: "誰在管這個網站",
    en: "Who runs this site",
    body: (
      <p>
        這是 {OWNER_NAME} 的個人網站，由站長一個人架設、維護。網站跑在站長自己家裡的電腦上，透過 Cloudflare 連上網路。
        沒有公司、廣告商或合作夥伴拿得到這裡的訪客資料。
      </p>
    ),
  },
  {
    id: "stats",
    zh: "訪客統計",
    en: "Visitor statistics",
    body: (
      <>
        <p>
          你的瀏覽器真的執行這個網站的程式時，每換一頁會送一次「看了哪一頁」。伺服器收到後只把它加進「分類 → 次數」，不留下一筆一筆的紀錄：
        </p>
        <BulletList
          items={[
            "會記的分類：頁面路徑（不含 ? 後面的參數）、從哪個網站點進來（只留網域）、國家（Cloudflare 判斷的國碼）、手機／平板／桌機、瀏覽器與作業系統的大類、台灣時間幾點。",
            "不記：IP、完整的瀏覽器識別字串（User-Agent）、完整網址、cookie，也沒有任何能把兩次造訪連到同一個人的代碼。",
            <>「新訪客」「新的一次瀏覽」是你的瀏覽器自己記一個「來過」的標記，送出去的只有「是／否」（每個標記是什麼，見 <In href="/cookies">Cookie 與本機儲存</In>）。</>,
            <>網址帶著 <Code>?ref=標記</Code> 進來時（站長發文用的連結），會把這個標記當成來源記下來，然後從網址列拿掉。</>,
            "每天的分類保留 120 天；累計的總數（例如各國累計造訪次數）會一直保留。",
            "同一個 IP 10 分鐘內最多算 20 次，避免有人灌數字（這個計數只在記憶體裡，見下面「防濫用」）。",
          ]}
        />
        <p>
          統計結果公開在 <In href="/stats">訪客分析</In>，只有彙總數字。
        </p>
      </>
    ),
  },
  {
    id: "server-logs",
    zh: "伺服器自動產生的紀錄",
    en: "Server logs",
    body: (
      <>
        <p>不管有沒有執行程式，每個送到伺服器的請求都會留下以下這些。全部都不存 IP：</p>
        <BulletList
          items={[
            "請求紀錄：時間、方法、網址（含 ? 後面的參數）、回應狀態、花了幾毫秒；不含 IP、User-Agent。用途是網站出錯時查原因。檔案滿 5MB 就換新、只留前一份，照現在的流量大約保留幾個小時到一天。",
            "未過濾流量：依 User-Agent 把每個頁面請求分成瀏覽器、搜尋引擎、AI 爬蟲、其他機器人，只存次數跟爬蟲的名稱（例如 Googlebot），每天的數字保留 120 天。",
            "找不到的網址（404）：只存路徑（不含參數）跟次數，保留 35 天；找漏洞的掃描器只算總數，不記路徑。",
            "回應速度：每小時的耗時分布，不含網址，保留 90 天。",
            "程式錯誤：網站程式出錯時記下時間、路徑（不含參數）、錯誤訊息；不記 cookie、header、IP。",
          ]}
        />
        <p>
          <strong className="font-normal">防濫用：</strong>
          「問我」、搜尋、文章回饋、訪客統計、AI 爬蟲檢查這幾個功能會用連線的 IP 計算短時間內的次數（例如每 10 分鐘最多幾次）。這個計數只放在記憶體裡、不寫進檔案，伺服器重新啟動就清空。
        </p>
      </>
    ),
  },
  {
    id: "performance",
    zh: "網頁效能與技術回報",
    en: "Performance reports",
    body: (
      <BulletList
        items={[
          "載入速度（Web Vitals）：瀏覽器回報這一頁多快顯示出來、多快回應操作（LCP、INP、CLS、FCP、TTFB 這五項數值）、手機或電腦、頁面路徑，以及這是第一次載入、站內換頁，還是按上一頁回來的。每頁每一項只留最近 200 筆，不存 IP、User-Agent。其中 LCP、INP、CLS 另外記「是頁面上哪個元素」（例如 main>section>img 這種版面位置，不含任何文字內容），每項全站只留最近 300 筆，用來找出拖慢或推動版面的地方。",
          "首頁 3D 背景：每個分頁回報一次實際用了哪一個版本（例如 WebGL），只存每天的次數。",
          "安全政策（CSP）回報：瀏覽器擋下不在允許清單裡的外部資源時，會自動回報「哪一條規則、被擋的網域、頁面路徑」，只存次數；不存 IP、完整網址。",
        ]}
      />
    ),
  },
  {
    id: "usage",
    zh: "匿名使用數據",
    en: "Anonymous usage data",
    body: (
      <>
        <p>
          為了知道哪些頁面讓人讀完、哪些按鈕沒人按、哪裡壞了，你的瀏覽器閒下來之後會多送五種「這個網站怎麼被用」的資料。
          <strong className="font-normal">沒有識別碼、不用 cookie、也不用 localStorage，伺服器只存每天的總數，保留 90 天</strong>，兩個不同的事件沒辦法連到同一個人。
        </p>
        <BulletList
          items={[
            "捲動深度：每個頁面「有幾次看到 25%、50%、75%、100%」，每次瀏覽每個門檻只算一次。一屏就看完的頁面不記。",
            <>互動次數：只有網站事先標好的幾個按鈕被按時會記（例如小工具的收藏星號、深色模式切換、文章回饋、交通頁的排序與選站），存「哪一頁、哪個按鈕、幾次」。不記你按了什麼內容、也不記你打的字。</>,
            "瀏覽器端的程式錯誤：網站的程式在你的瀏覽器出錯時，記哪一頁、錯誤訊息的前 120 個字（網址裡 ? 後面的參數會先去掉）、程式檔名與行號、瀏覽器大類（Chrome／Safari／Firefox／其他）。同一個分頁最多回報 5 筆，瀏覽器外掛造成的錯誤不收。",
            "停留時間：這一頁畫面看得見的時間，只送落在哪一個區間（少於 10 秒、10–30 秒、30 秒–2 分、2–10 分、超過 10 分），不送精確秒數；背景分頁不算。",
            "交通頁的熱門查詢：高鐵、客運等交通小工具只記你從選單選好的「起站 → 訖站」組合次數，改完起訖站停下來才算一次。站名只來自選單，打字搜尋的內容不會送出。",
          ]}
        />
        <BulletList
          items={[
            "不收：IP、完整的瀏覽器識別字串（User-Agent）、cookie、任何帳號或隨機代碼、精確時間點、你打的任何文字。",
            "伺服器收到後只加進「頁面或按鈕 → 次數」；錯誤只多留「最近一次」發生的時間。每種資料每天的項目數有上限，亂送的資料灌不爆。",
            "批次用 sendBeacon 在你離開頁面或累積 20 筆時送出；站長自己標了「不計入」的裝置、站長後台完全不送。",
            "同一個 IP 每分鐘最多送 20 批，超過的直接丟掉（計數只在記憶體，見「防濫用」）。",
            "每天一個檔案，超過 90 天自動刪除；結果只有站長在後台看得到，用來改善網站，沒有給任何第三方。",
          ]}
        />
      </>
    ),
  },
  {
    id: "you-send",
    zh: "你主動送出的東西",
    en: "What you choose to send",
    body: (
      <>
        <p>
          <strong className="font-normal">「問我」的提問（<In href="/ask">/ask</In>）</strong>：由跑在站長電腦上的本地 AI 回答，
          <strong className="font-normal">不會送到雲端 AI 服務</strong>。會記下：時間、問題、回答（截斷）、列出的來源、花了多久、是這段對話的第幾個問題、有沒有答完。
          email、電話號碼、看起來像金鑰的長字串會先遮掉才存。不記 IP、User-Agent 或任何帳號。保留 90 天、最多 2000 筆，只有站長看得到，用來看大家想知道什麼、哪些題目答得不好；沒有拿來訓練模型。
          請不要在裡面輸入個人隱私資料。
        </p>
        <p>
          <strong className="font-normal">文章最後的「有幫到你嗎？」</strong>：只記「哪一篇、有或沒有、沒有的原因（三選一）、哪一天」的次數，不記是誰按的，保留 365 天。
          你的瀏覽器會記住「這篇答過了」，下次就不再問。
        </p>
        <p>
          <strong className="font-normal">搜尋</strong>（Ctrl+K 快速跳轉、記事頁的文章搜尋框、404 頁的「你是不是要找」）：你每打一個字就會送到伺服器比對文章（打到一半的字也會送出；另外會先下載一份文章標題清單，在你的瀏覽器裡先比對標題），搜尋字不另外儲存，但跟其他請求一樣，網址會短暫出現在上面的請求紀錄裡。常見搜尋字的結果（只有文章標題與片段，不含任何個人資料、也不記是誰搜的）會暫存在 Cloudflare 的邊緣節點最多一天，下一個人搜同樣的字就直接從那裡回。
        </p>
        <p>
          <strong className="font-normal"><In href="/tools">小工具</In></strong>：大部分在你的瀏覽器裡計算，輸入的內容不會送出（例如飛行紀錄海報、CSP 解讀、User-Agent 判斷）。
          需要伺服器的幾個——AI 爬蟲檢查（伺服器替你去讀對方網站的 robots.txt）、METAR 翻譯機的「載入最新」電報——不記錄誰查了什麼，只有網址會短暫出現在請求紀錄裡。
        </p>
      </>
    ),
  },
  {
    id: "presence",
    zh: "「現在幾個人在看」與外部連結",
    en: "Online count & outbound links",
    body: (
      <BulletList
        items={[
          "現在在線人數：每個分頁每 30 秒回報一次「還在」，用的是分頁裡臨時產生的隨機代碼（關掉分頁就沒了）。伺服器只放在記憶體，70 秒沒回報就不算，不寫檔、不存 IP。",
          <>
            外部連結：部分站外連結會先經過 <Code>/go/代號</Code> 再轉過去，只記「哪個代號、哪一天、幾次」，保留 120 天；不記 IP、從哪一頁點的、cookie。
            只會轉到事先列好的網址，不會被拿去轉到任意網站。
          </>,
          <>
            站內搜尋（<kbd>Ctrl</kbd>+<kbd>K</kbd> 快速跳轉）：你停下打字約 1.5 秒後，會匿名記一筆「搜尋字、有沒有結果、之後點了哪一頁」，按天彙總成次數，保留 90 天，只有站長在後台看得到，用來知道大家想找什麼、站上缺什麼。
            不記 IP、cookie、時間點與是誰搜的；打到一半的字不會被記錄（只有停下 1.5 秒的那個字）；像 email、網址、長串數字的字會被直接丟掉，不存。
          </>,
        ]}
      />
    ),
  },
  {
    id: "affiliate",
    zh: "聯盟連結",
    en: "Affiliate links",
    body: (
      <>
        <p>
          本站部分連結是聯盟連結（目前是 Klook）：你點進去並在對方網站購買，站長可能獲得分潤，<strong className="font-normal">不影響你的價格</strong>。
        </p>
        <BulletList
          items={[
            "只放在少數小工具結果的最後（例如 JR Pass 試算結論是划算時），旁邊標「聯盟連結」；結論不划算時不放，換匯、消費稅、租屋、買房這類純資訊工具不放。",
            "連結只是一般連結，開在新分頁，帶 rel=\"sponsored nofollow noopener\"；本站不載入 Klook 的腳本、圖片或追蹤碼，也不會把你的任何資料交給 Klook。",
            <>連結被按了幾次，只算進上面「匿名使用數據」的互動次數（哪一頁、哪個連結、每天幾次），不知道是誰按的。點進 Klook 之後的資料由 Klook 自己的隱私權政策管。</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "third-parties",
    zh: "第三方服務",
    en: "Third parties",
    body: (
      <>
        <BulletList
          items={[
            <>
              <strong className="font-normal">Cloudflare</strong>：網站的網域、加密連線、快取跟防護都經過 Cloudflare。它是網路服務商，會處理連線資訊（包括 IP）；站長只拿得到每天的彙總數字（不重複訪客數、瀏覽數、請求數）。
              細節見 <Ext href="https://www.cloudflare.com/privacypolicy/">Cloudflare 的隱私權政策</Ext>。
            </>,
            <>
              <strong className="font-normal">Cloudflare Web Analytics</strong>：Cloudflare 會在網頁裡加入一小段分析程式（<Code>static.<wbr />cloudflareinsights.<wbr />com</Code>），把頁面載入速度跟瀏覽次數回報給 Cloudflare。依 Cloudflare 的說明，這個服務不使用 cookie、不做跨站追蹤。
            </>,
            "Cloudflare 的 email 保護：頁面上的信箱會被 Cloudflare 編碼、再由同網域的一小段程式還原，避免被爬蟲收集。",
            <>
              <strong className="font-normal">Spotify</strong>：首頁「正在聽」是伺服器向 Spotify 讀取站長自己的播放狀態；專輯封面圖片由你的瀏覽器直接從 Spotify 的圖片伺服器（<Code>i.scdn.co</Code>）載入，所以 Spotify 會收到一般的圖片請求（包括你的 IP）。
            </>,
            <>
              <strong className="font-normal">GitHub 貢獻圖</strong>：平常是網站自己畫的；抓不到 GitHub 資料時，會改由你的瀏覽器直接載入 <Code>ghchart.rshah.org</Code> 的圖片。
            </>,
          ]}
        />
        <p>
          字型、程式庫都放在這個網站自己身上，不從 Google Fonts 或其他 CDN 載入。天氣、匯率、機場航班、空氣品質、飛機機型這些即時資料，是伺服器自己去公開來源抓的，不會帶上任何訪客的資料。
        </p>
        <p>
          這個網站<strong className="font-normal">沒有</strong>：廣告、Google Analytics、Facebook Pixel 之類的追蹤程式、社群分享按鈕、嵌入的影片或留言系統。
        </p>
      </>
    ),
  },
  {
    id: "youtube",
    zh: "站長的 YouTube 頻道資料",
    en: "YouTube",
    body: (
      <p>
        站長把雷達週報等影片發布在自己的 YouTube 頻道，並用 YouTube Data API 與 YouTube Analytics API（唯讀權限）讀取
        <strong className="font-normal">自己頻道</strong>的觀看數、觀看時間、流量來源等報表，顯示在只有站長能看的後台。
        這個網站不讀取、不儲存任何訪客或其他 YouTube 使用者的資料，也不會把這些報表提供給第三方。
        站長可隨時在 Google 帳戶的「第三方存取權」撤銷授權。使用 YouTube 服務也適用
        <Ext href="https://policies.google.com/privacy"> Google 隱私權政策</Ext>。
      </p>
    ),
  },
  {
    id: "admin",
    zh: "站長後台",
    en: "Admin area",
    body: (
      <p>
        <Code>/admin</Code> 只有站長進得去：從外面連進來要先通過 Cloudflare 的登入頁（Google 帳號或 email 驗證碼），輸入的帳號由 Cloudflare 處理。
        後台的登入紀錄只記站長自己的登入：登入方式、國家、裝置大類（例如「桌機 · Windows · Chrome」），不存 IP、完整 User-Agent。
        一般訪客不會被記到這裡；想看後台長什麼樣，可以用 <In href="/demo/admin">範例資料參觀</In>。
      </p>
    ),
  },
  {
    id: "backup",
    zh: "備份",
    en: "Backups",
    body: (
      <p>
        統計的彙總數字跟站長後台的資料每天備份兩份：一份在同一台電腦的另一顆硬碟（保留最近 30 份），一份加密後存在站長的私人雲端倉庫。
        「問我」的提問紀錄、文章回饋、外部連結點擊數、伺服器請求紀錄<strong className="font-normal">不在</strong>備份裡。
      </p>
    ),
  },
  {
    id: "choices",
    zh: "你可以怎麼做",
    en: "Your choices",
    body: (
      <>
        <BulletList
          items={[
            "不想被算進統計：關掉 JavaScript，或用會擋分析程式的擴充功能。網站大部分的內容照樣看得到，只有需要互動的功能（問我、小工具、即時資料）會不能用。",
            <>清掉存在你瀏覽器裡的設定：在瀏覽器的網站設定裡清除 kbs0830.com 的資料（每一項是什麼見 <In href="/cookies">Cookie 與本機儲存</In>）。</>,
            "統計只有彙總數字，連站長也找不出「哪一筆是你」，所以沒有可以查詢或刪除的個人資料。",
            "想刪掉自己在「問我」問過的問題：寫信告訴我大概的時間跟內容，我找到就刪。",
          ]}
        />
        <p>想看、更正或刪除跟你有關的資料，或對這份聲明有任何問題，寫信到 {mail}。</p>
        <p>
          本網站不針對兒童，沒有會員註冊，不會刻意收集兒童的個人資料；如果你是家長，認為孩子在「問我」裡留下了個人資料，寫信到 {mail}，我找到就刪。
        </p>
      </>
    ),
  },
  {
    id: "changes",
    zh: "這份聲明的變更",
    en: "Changes",
    body: (
      <p>
        網站新增或修改收集資料的功能時，會直接更新這一頁，上方的「最後更新」日期跟著改；每一次修改的內容都看得到（上方的「修改紀錄」，網站的原始碼是公開的）。
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <PolicyPage
      href="/privacy"
      eyebrow="Privacy"
      title={<DotList items={["隱私權聲明", "Privacy"]} />}
      intro="這是個人網站，不賣東西、不放廣告、不追蹤你（少數小工具結果最後有標明的聯盟連結，見「聯盟連結」一節）。下面每一項都是照網站實際的程式寫的：收了什麼、存多久、誰看得到。"
      updated="2026-12-13"
      summary={[
        "網站自己不設 cookie，也沒有廣告或跨站追蹤。",
        "少數小工具結果最後有標明「聯盟連結」的連結（Klook）：你購買時站長可能獲得分潤，不影響你的價格。",
        "訪客統計只存「分類 → 次數」，不存 IP、不存一筆一筆的瀏覽紀錄；捲動、點擊、錯誤、停留時間也一樣是匿名的每日總數，保留 90 天。",
        "會留下你打的文字的，只有「問我」的提問（先遮掉 email、電話，保留 90 天）。",
        "網站跑在站長自己的電腦上，經過 Cloudflare；Spotify 封面、Cloudflare 分析是瀏覽器會直接連到的第三方。",
      ]}
      sections={sections}
    />
  );
}

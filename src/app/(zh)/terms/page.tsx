import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, In, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";

// 使用條款（2026-11-29）。寫的是這個網站實際有的東西：文章、即時資料（匯率、航班、天氣、雷達）、小工具、/ask（本機小模型）、
// 公開 API（/api/v1，CORS 全開、快取一小時）與 MCP（/mcp，有次數限制）、/go 轉址。
// 刻意沒寫「準據法／管轄法院」：使用者 2026-11-29 決定不寫（「不寫管轄法院」），不要自己加回去。
export const metadata: Metadata = withShare({
  title: `使用條款 · Terms — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站的使用規則：文章與即時資料僅供參考、小工具是估算、AI 回答可能出錯、公開 API 請合理使用、請不要攻擊或灌流量。`,
  alternates: { canonical: "/terms" },
});

const sections: PolicySection[] = [
  {
    id: "about",
    zh: "這是什麼網站",
    en: "About this site",
    body: (
      <p>
        這是 {OWNER_NAME} 的個人網站：作品集、技術文章、旅行紀錄，還有一些順手做的小工具跟即時資料。免費、不用註冊、不賣東西。
        使用這個網站，就代表你同意下面這些規則；不同意的話，請不要使用。
      </p>
    ),
  },
  {
    id: "content",
    zh: "文章與內容",
    en: "Articles & content",
    body: (
      <>
        <p>
          文章寫的是站長實際做過、測過的事，寫的當下是對的。但軟體會更新、做法會過時，每個人的環境也不一樣：
          照著做之前請自己判斷，特別是會刪檔、改系統設定、改正式環境的步驟，先備份再動手。
        </p>
        <p>
          站長會盡量讓內容正確，但<strong className="font-normal">不保證</strong>內容完整、正確或適合你的用途；因為使用這裡的內容造成的任何損失，站長不負責。
          發現寫錯的地方，歡迎寫信告訴我。
        </p>
      </>
    ),
  },
  {
    id: "live-data",
    zh: "即時資料與小工具",
    en: "Live data & tools",
    body: (
      <>
        <p>
          日幣匯率、機場航班、天氣、空氣品質、雷達收到的飛機這些即時資料，來自銀行、機場、氣象單位的公開資料，或站長自己架的接收器。它們可能延遲、缺漏或出錯，抓不到新資料時會顯示上一次的數字。
        </p>
        <p>
          <strong className="font-normal">換匯、搭機、出門之前，請以銀行、航空公司、機場、氣象單位的官方資訊為準。</strong>
          小工具算出來的結果（消費稅、機場距離、飛行時間、顯存、電費）都是估算，僅供參考。
        </p>
      </>
    ),
  },
  {
    id: "ai",
    zh: "AI 小助理的回答",
    en: "AI answers",
    body: (
      <p>
        <In href="/ask">問我</In> 是跑在站長電腦上的小型 AI 模型，會答錯，也可能講得很有自信但其實是編的。回答會附上網站裡的來源連結，請以原文為準；
        回答不代表站長的正式意見。請不要輸入個人資料；使用次數有上限，問太快會請你等一下。詳細見 <In href="/ai">AI 使用說明</In>。
      </p>
    ),
  },
  {
    id: "api",
    zh: "公開 API 與 MCP",
    en: "Public API & MCP",
    body: (
      <>
        <p>
          <In href="/developers">公開 API</In>（<Code>/api/v1</Code>）跟 MCP 伺服器（<Code>/mcp</Code>）可以免費使用，不用申請金鑰：
        </p>
        <BulletList
          items={[
            "請合理使用：自己快取結果，不要短時間內大量請求。這個網站跑在一台家用電腦上。",
            "部分功能有次數限制，超過會回 429，等一下再試就好。",
            "格式跟內容可能會調整，也可能停止提供；不保證隨時可用（實際可用率記錄在維運狀態頁）。",
            "使用 API 拿到的文章、作品內容，著作權規則跟網站本身一樣（見授權與版權）。",
          ]}
        />
      </>
    ),
  },
  {
    id: "dont",
    zh: "請不要做的事",
    en: "Please don't",
    body: (
      <>
        <BulletList
          items={[
            "攻擊網站：掃描漏洞、灌流量、試著繞過次數限制或後台的登入。發現漏洞請照「安全回報」的方式告訴我。",
            "用程式大量送出「問我」的提問、文章回饋或統計回報，或故意灌假的數字。",
            "冒用站長的名義，或把這裡的內容改寫後當成自己的原創發表。",
          ]}
        />
        <p>
          搜尋引擎跟 AI 爬蟲歡迎來讀，照 <Code>robots.txt</Code> 的規則就好。違反上面規則的連線，可能會被擋掉。
        </p>
      </>
    ),
  },
  {
    id: "links",
    zh: "外部連結",
    en: "External links",
    body: (
      <p>
        網站裡有很多連到其他網站的連結（GitHub、銀行、機場、文章引用的資料）。那些網站的內容跟隱私權做法由它們自己負責，站長不負責。
      </p>
    ),
  },
  {
    id: "copyright",
    zh: "著作權",
    en: "Copyright",
    body: (
      <p>
        文章、照片、作品說明的著作權屬於站長；能怎麼引用、程式碼能不能用，見 <In href="/license">授權與版權</In>。
      </p>
    ),
  },
  {
    id: "availability",
    zh: "網站會變動、會暫停",
    en: "Availability",
    body: (
      <p>
        網站跑在站長家裡的電腦上，會因為停電、網路、更新或維修而暫停。功能、頁面、網址都可能隨時新增、修改或拿掉，不另外通知。
        發生過的事故跟可用率公開在 <In href="/status">維運狀態</In>。
      </p>
    ),
  },
  {
    id: "changes",
    zh: "條款的變更與聯絡",
    en: "Changes & contact",
    body: (
      <p>
        條款修改時會直接更新這一頁，上方的日期跟著改，每次改了什麼都看得到（「修改紀錄」）。有任何問題，寫信到{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        。
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <PolicyPage
      href="/terms"
      eyebrow="Terms"
      title={<DotList items={["使用條款", "Terms"]} />}
      intro="不是很長，也盡量不寫法律腔。重點是：內容僅供參考、即時資料以官方為準、請不要攻擊這台家用電腦。"
      updated="2026-11-30"
      summary={[
        "文章是實際做過的紀錄，但不保證適合你的環境；照著做之前先備份。",
        "匯率、航班、天氣以官方資訊為準；小工具的結果是估算。",
        "AI 小助理會答錯，請看它附的來源。",
        "公開 API 免費用，請自己快取、不要大量請求。",
      ]}
      sections={sections}
    />
  );
}

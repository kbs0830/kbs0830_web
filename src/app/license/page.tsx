import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PolicyPage, { Ext, In, textLink, type PolicySection } from "@/components/layout/PolicyPage";
import BulletList from "@/components/ui/BulletList";
import { EMAIL, OWNER_NAME, REPO_URL } from "@/lib/site/site";

// 授權與版權（2026-11-29）。
// ⚠️ 「文章與內容」「網站原始碼」「文章裡的程式碼片段」這三條是暫定的保守預設，等使用者決定（2026-11-29 回報時列為待決定）：
//   - 文章：保留所有權利、歡迎附連結引用片段（也可以改 CC BY 4.0 之類）
//   - repo 沒有 LICENSE 檔（gh repo view：licenseInfo null）＝法律上保留所有權利；site.config.ts 提到之後可能賣模板（TODO E12），所以沒有自己加開源授權
//   - 文章裡的程式碼片段：可以自由使用
// 第三方授權是 2026-11-29 從 node_modules 的 package.json 讀的；資料來源對照 lib/live/*.ts、lib/travel/*.ts、scripts/lib/radar.js。
export const metadata: Metadata = withShare({
  title: `授權與版權 · License — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站的文章、照片、程式碼能不能用、要怎麼引用，以及網站用到的字型、程式庫、公開資料的來源與授權。`,
  alternates: { canonical: "/license" },
});

const sections: PolicySection[] = [
  {
    id: "content",
    zh: "文章、照片與內容",
    en: "Articles & photos",
    body: (
      <>
        <p>
          這個網站的文章、照片、作品說明、版面設計，著作權屬於 {OWNER_NAME}（© 2026）。
        </p>
        <BulletList
          items={[
            "歡迎引用：引用一小段並附上原文連結，不用先問。",
            "整篇轉載、翻譯、集結成冊或商業使用：請先寫信詢問。",
            "站長的名字、照片、頭像請不要拿去代表其他人或其他服務。",
          ]}
        />
      </>
    ),
  },
  {
    id: "code",
    zh: "程式碼",
    en: "Code",
    body: (
      <>
        <BulletList
          items={[
            <>
              <strong className="font-normal">文章裡的程式碼片段</strong>（指令、設定檔、範例程式）：可以自由複製、修改、用在自己的專案裡，包括商業用途，不用標示出處（附上連結的話我會很開心）。
            </>,
            <>
              <strong className="font-normal">這個網站的原始碼</strong>公開在 <Ext href={REPO_URL}>GitHub</Ext>，歡迎看、歡迎參考做法。不過目前沒有附開源授權條款，
              法律上等於保留所有權利；想直接拿整份或大段程式去用，請先寫信。
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "fonts-libs",
    zh: "字型與程式庫",
    en: "Fonts & libraries",
    body: (
      <>
        <p>這個網站站在很多開源專案的肩膀上：</p>
        <BulletList
          items={[
            "字型：Noto Serif JP（標題）、Geist、Geist Mono（內文、程式碼），皆為 SIL Open Font License 1.1；分享卡片上的中文用 Noto Serif TC（同為 SIL OFL 1.1）。",
            "框架：Next.js、React（MIT）。",
            "3D：three.js、React Three Fiber、Drei（MIT）。",
            "樣式：Tailwind CSS（MIT）。",
            "文章：next-mdx-remote（MPL-2.0）、remark-gfm、gray-matter（MIT）；圖表 Mermaid（MIT）。",
            "瀏覽器端影像辨識（作品頁的示範）：ONNX Runtime Web（MIT）。",
          ]}
        />
      </>
    ),
  },
  {
    id: "data",
    zh: "資料來源",
    en: "Data sources",
    body: (
      <>
        <BulletList
          items={[
            <>天氣、空氣品質：<Ext href="https://open-meteo.com/">Open-Meteo</Ext>（CC BY 4.0）；空氣品質指標依環境部的 AQI 公式換算。</>,
            <>機場天氣電報（METAR）：美國 NOAA 航空氣象中心 <Ext href="https://aviationweather.gov/">aviationweather.gov</Ext>。</>,
            "日幣匯率：各銀行公開的牌價（台灣銀行、玉山銀行等），走勢來自 Yahoo Finance。",
            "機場航班：高雄國際航空站、福岡機場公開的即時航班資訊。",
            <>機場座標：<Ext href="https://ourairports.com/">OurAirports</Ext>（公有領域）。</>,
            <>雷達收到的飛機：站長自己架的 ADS-B 接收器；機型查詢用 <Ext href="https://www.adsbdb.com/">adsbdb</Ext>。</>,
            "GitHub 貢獻圖：GitHub 公開的個人頁資料。",
            "「正在聽」：Spotify；專輯封面的著作權屬於各唱片公司與藝人。",
          ]}
        />
        <p>這些資料的正確性由各來源負責，使用時的注意事項見 <In href="/terms">使用條款</In>。</p>
      </>
    ),
  },
  {
    id: "trademarks",
    zh: "商標",
    en: "Trademarks",
    body: (
      <p>
        文章裡提到的產品、服務、公司名稱跟標誌，屬於各自的所有者。提到它們只是說明用途，不代表合作或背書。
      </p>
    ),
  },
  {
    id: "contact",
    zh: "詢問",
    en: "Contact",
    body: (
      <p>
        轉載、授權、或發現網站用了你的東西但沒有標示清楚，寫信到{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        。
      </p>
    ),
  },
];

export default function LicensePage() {
  return (
    <PolicyPage
      href="/license"
      eyebrow="License"
      title={<>授權與版權 &nbsp;·&nbsp; License</>}
      intro="文章跟照片能不能用、程式碼可以拿去做什麼，還有這個網站用到的字型、程式庫、公開資料。"
      updated="2026-11-29"
      summary={[
        "引用一小段文章、附上連結：不用問。整篇轉載、商業使用：先寫信。",
        "文章裡的程式碼片段：自由使用，商業用途也可以。",
        "網站原始碼公開在 GitHub 供參考，但沒有附開源授權。",
      ]}
      sections={sections}
    />
  );
}

import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME, REPO_URL } from "@/shared/site/site";

// 授權與版權（2026-11-29）。
// 「文章與內容」：保留所有權利、歡迎附連結引用片段——使用者 2026-11-29 決定維持（「文章授權維持現狀」），不改 CC。
// 網站原始碼：repo 根目錄 LICENSE.md＝PolyForm Noncommercial 1.0.0（使用者 2026-11-30 選的；MIT 會讓之後賣模板〔TODO E12〕沒有意義）。
//   「程式碼」那一節是那份條款的白話摘要，改 LICENSE.md 的範圍（排除哪些資料夾）要同步改這裡。
// 文章裡的程式碼片段：可以自由使用（2026-11-29 的預設，LICENSE.md 也寫了同一句）。
// 第三方授權是 2026-11-29 從 node_modules 的 package.json 讀的；資料來源對照 各功能 features/*/lib/ 的即時資料與旅行資料、scripts/lib/radar.js。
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
              <strong className="font-normal">這個網站的原始碼</strong>公開在 <Ext href={REPO_URL}>GitHub</Ext>，以{" "}
              <Ext href="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial 1.0.0</Ext> 授權（條款全文在 repo 的{" "}
              <Ext href={`${REPO_URL}/blob/main/LICENSE.md`}>LICENSE.md</Ext>）。
            </>,
          ]}
        />
        <p>PolyForm Noncommercial 的意思是：</p>
        <BulletList
          items={[
            "可以：個人學習、研究、實驗、興趣專案這類沒有打算拿來賺錢的用途；學校、非營利組織、公共研究機構、政府機關使用也可以。範圍內可以自由使用、修改、分享。",
            <>
              分享（包括改過的版本）時：要附上授權條款或它的網址，以及 LICENSE.md 裡 <Code>Required Notice:</Code> 開頭的那一行。
            </>,
            "商業使用（公司產品、接案交付、拿去賣）：不在授權範圍內，請先寫信，可以另外談授權。",
            "它不是 OSI 認定的「開源授權」，比較接近「原始碼公開、非商業可用」。",
          ]}
        />
        <p>不在這份授權內的：</p>
        <BulletList
          items={[
            "文章、照片、作品說明、履歷、名字與頭像：照上一節，保留所有權利。",
            "repo 裡別人的東西：字型（SIL OFL 1.1）、ONNX Runtime Web（MIT）、作品頁示範用的 YOLOX 模型（Apache-2.0）、選舉地圖跟機場的公開資料，依各自的授權與來源條款。",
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
            <>直播（<In href="/radar/live">/radar/live</In>）的背景音樂：來自 YouTube 音效庫（YouTube Audio Library）標示為不需註明出處的曲目；正在播的曲名與作者仍會顯示在直播畫面左下角。</>,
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
      title={<DotList items={["授權與版權", "License"]} />}
      intro="文章跟照片能不能用、程式碼可以拿去做什麼，還有這個網站用到的字型、程式庫、公開資料。"
      updated="2026-12-02"
      summary={[
        "引用一小段文章、附上連結：不用問。整篇轉載、商業使用：先寫信。",
        "文章裡的程式碼片段：自由使用，商業用途也可以。",
        "網站原始碼：非商業用途可以自由使用、修改（PolyForm Noncommercial）；商業使用先寫信。",
      ]}
      sections={sections}
    />
  );
}

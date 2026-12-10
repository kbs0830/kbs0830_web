import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFold from "@/shared/tool-kit/ToolFold";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import ElectionApp from "@/features/election-map/components/ElectionApp";
import { electionFirstView } from "@/features/election-map/lib/first-view";
import { OWNER_NAME } from "@/shared/site/site";
import meta from "../../../../../public/election/meta.json";

// 2026-11-30：互動地圖是站內 React 元件（features/election-map/components/），資料在 public/election/*.json、切到哪個資料集才載入。
// 資料由 Python 專案（election-analysis）產生：src/export_json.py → scripts/sync-election.js 複製過來，整合計畫見該專案 docs/INTEGRATION_PLAN.md。

// 年份範圍與註記從 public/election/meta.json 讀（election-analysis 的 export_json.py 產生），資料更新後頁面文字自己跟著，不手寫年份
const D = meta.datasets;
const span = (x: { first: number; last: number }) => (x.first === x.last ? `${x.first}` : `${x.first}–${x.last}`);
const allFrom = Math.min(...Object.values(D).map((x) => x.first));
const allTo = Math.max(...Object.values(D).map((x) => x.last));

export const metadata: Metadata = withShare({
  title: `台灣選舉地圖：縣市長、總統、立委、議員、村里長、公投（細到鄉鎮） · Election Map — ${OWNER_NAME}`,
  description: `${allFrom}–${allTo} 台灣縣市長、總統、立委、議員、村里長選舉與全國性公投的互動地圖：政黨版圖、投票率、歷屆連續執政與換黨，可點進每個縣市看鄉鎮市區，也能疊上戶籍人口結構（老年人口占比），看人口跟投票率、政黨得票的關係。資料來自中央選舉委員會與內政部戶政司開放資料。`,
  alternates: { canonical: "/tools/election-map" },
});

export default function Page() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Election Map"
      title={<>台灣選舉地圖</>}
      intro="縣市長、總統、立委、議員、村里長與公投的政黨版圖和投票率。點縣市看明細，再進到鄉鎮市區。只呈現資料，不評論。"
    >
      <ToolJsonLd href="/tools/election-map" />
      <DatasetJsonLd tool="election-map" />

      {/* 第一張圖（預設狀態）build 時先算好，HTML 一到就有地圖（2026-12-04，features/election-map/lib/first-view.ts） */}
      <ElectionApp first={electionFirstView()} />

      {/* 地圖下面的說明（2026-12-08，桌機 LCP）：載入時地圖先留 3,080px 高，這段一定在第一屏外，先跳過排版。
          LCP＝第一次繪製，前面那次 Layout 在 CPU×4 下 ~430ms（大多是中文字 shaping）；注入同樣的 content-visibility 交錯 7 輪：
          Layout 428→343ms、LCP 1,100→1,008ms（1366×768）。--cv-h＝實際內容高（2026-12-08 量：390px 寬 1,232、1366／1440 寬 648；2026-12-11 兩段說明預設收合後量：263、271）。
          -m-2 p-2：content-visibility 帶 paint containment，貼邊的對焦框（outline-offset 2px）會被切掉，往外留 8px、版面不變 */}
      <div className="cv-auto -m-2 p-2 [--cv-h:263px] md:[--cv-h:271px]">
        <ToolFold title="可以看什麼 · What">
        <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
          <li>
            <b className="font-medium">縣市長</b>（{span(D.M)}）、<b className="font-medium">總統</b>（{span(D.P)}）、<b className="font-medium">立委</b>（區域 {span(D.L)}，不分區政黨票 2008 起）、<b className="font-medium">議員</b>（{span(D.C)}）、<b className="font-medium">村里長</b>（{span(D.V)}）、<b className="font-medium">公投</b>（全國性 {D.R.n} 案，{span(D.R)}）
          </li>
          <li>每一種都能看<b className="font-medium">縣市</b>和<b className="font-medium">鄉鎮市區</b>（368 個）；顏色可切成政黨、投票率（公投另有同意率）</li>
          <li>點開縣市或鄉鎮：前幾名得票、領先票數、<b className="font-medium">歷屆時間軸</b>（連續執政幾屆、換黨幾次）</li>
          <li>
            <b className="font-medium">人口結構</b>（2018 年起）：「顯示」選<b className="font-medium">老年人口占比</b>，地圖直接畫 65 歲以上的比例；明細多一塊戶籍人口、65 歲以上、20–39 歲、中位年齡；地圖下方的「<b className="font-medium">人口與結果的關係</b>」是散布圖，每個鄉鎮市區一個點，可選橫軸（65 歲以上占比、20–39 歲占比、中位年齡）與縱軸（投票率、民進黨或國民黨得票率、公投同意率），附相關係數
          </li>
          <li>手機版：地圖在第一屏，選舉類型、年份收在「篩選」鈕裡，明細在地圖下方（捲到地圖時黏在畫面底部）；選到的縣市、年份會寫進網址，可以直接分享</li>
          <li>鍵盤：地圖只佔一個 Tab 停靠點，進到地圖後用方向鍵往東西南北移動、Home／End 跳到最北／最南、Enter 選取；太小點不到的縣市可以用「跳到」選單或下面的列表</li>
        </ul>
        </ToolFold>

        <ToolFold title="讀圖前要知道 · Notes">
        <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
          <li>「換黨」是看當選人登記的政黨欄，不等於陣營真的變了（例：同一人從黨籍改登記無黨籍也算）。</li>
          <li>議員只計區域議員的政黨得票；原住民議員、原住民立委是另一張選票，不放進鄉鎮得票。村里長一個村里一場選舉，所以用占比呈現。</li>
          <li>台中、台南、高雄 2010 年縣市合併：縣市長與議員 2010 前的縣市邊界不同，地圖標灰色不比較；總統、立委、公投把合併前的縣與市加總。</li>
          {meta.caveats.map((c) => (
            <li key={c}>{c}</li>
          ))}
          <li>鄉鎮界是 2010 年版、經過簡化，之後的行政區微調沒反映；離島位置與大小是示意。</li>
          <li>
            人口是<b className="font-medium">戶籍人口</b>（登記在那裡的人，不是實際住在那裡的人），取投票日前最後一個月底；戶政司的月資料從 2018 年起，更早的屆次沒有人口圖層。散布圖是地區層級的關係，<b className="font-medium">不能推論個人怎麼投</b>，也不是因果。烏坵鄉人口很少、地圖沒畫，只算進金門縣的縣市數字。
          </li>
        </ul>
        </ToolFold>

        <ToolFaq href="/tools/election-map" />
        <ToolNote href="/tools/election-map">
          <p>
            資料來源：中央選舉委員會「選舉資料庫」與「115年選舉計票資訊查詢網站」。選舉資料庫在政府資料開放平臺的資料集為「選舉資料庫(含選舉區資料)」，授權為政府資料開放授權條款－第1版，已整理、加總、重新計算占比與投票率。
          </p>
          <p>
            顯名聲明：中央選舉委員會 2024 選舉資料庫(含選舉區資料)。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：
            <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">https://data.gov.tw/license</a>
            。本頁不構成中央選舉委員會的推薦、同意或核准；結果與通過與否以中選會公告為準。
          </p>
          <p>
            人口結構：內政部戶政司「村里戶數、單一年齡人口（新增區域代碼）」（政府資料開放平臺資料集 77132，API 逐月取得），已加總到鄉鎮市區並換算占比、中位年齡。
            顯名聲明：內政部戶政司，村里戶數、單一年齡人口（新增區域代碼）。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：
            <a href="https://data.gov.tw/license" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">https://data.gov.tw/license</a>
            。本頁不構成內政部戶政司的推薦、同意或核准。
          </p>
          <p>
            地圖邊界：
            <a href="https://github.com/g0v/twgeojson" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">g0v/twgeojson</a>
            （CC0 1.0，原始資料為內政部的行政區界線），已再簡化。
          </p>
          <p>個人興趣專案，資料處理用 Python，整理過程與驗證數字放在 GitHub 的 election-analysis 專案。</p>
        </ToolNote>
      </div>
    </PageShell>
  );
}

import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import ElectionApp from "@/components/election/ElectionApp";
import { OWNER_NAME } from "@/lib/site/site";
import meta from "../../../../public/election/meta.json";

// 2026-11-30：互動地圖是站內 React 元件（components/election/），資料在 public/election/*.json、切到哪個資料集才載入。
// 資料由 Python 專案（election-analysis）產生：src/export_json.py → scripts/sync-election.js 複製過來，整合計畫見該專案 docs/INTEGRATION_PLAN.md。

// 年份範圍與註記從 public/election/meta.json 讀（election-analysis 的 export_json.py 產生），資料更新後頁面文字自己跟著，不手寫年份
const D = meta.datasets;
const span = (x: { first: number; last: number }) => (x.first === x.last ? `${x.first}` : `${x.first}–${x.last}`);
const allFrom = Math.min(...Object.values(D).map((x) => x.first));
const allTo = Math.max(...Object.values(D).map((x) => x.last));

export const metadata: Metadata = withShare({
  title: `台灣選舉地圖：縣市長、總統、立委、議員、村里長、公投（細到鄉鎮） · Election Map — ${OWNER_NAME}`,
  description: `${allFrom}–${allTo} 台灣縣市長、總統、立委、議員、村里長選舉與全國性公投的互動地圖：政黨版圖、投票率、歷屆連續執政與換黨，可點進每個縣市看鄉鎮市區。資料來自中央選舉委員會開放資料。`,
  alternates: { canonical: "/tools/election-map" },
});

const h2 = "mt-10 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

export default function Page() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Election Map"
      title={<>台灣選舉地圖</>}
      intro="縣市長、總統、立委、議員、村里長與全國性公投的政黨版圖和投票率。點縣市看明細，再點「看鄉鎮」進到鄉鎮市區。只呈現資料，不評論。"
    >
      <ToolJsonLd href="/tools/election-map" />

      <ElectionApp />

      <h2 className={h2}>可以看什麼 · What</h2>
      <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
        <li>
          <b className="font-medium">縣市長</b>（{span(D.M)}）、<b className="font-medium">總統</b>（{span(D.P)}）、<b className="font-medium">立委</b>（區域 {span(D.L)}，不分區政黨票 2008 起）、<b className="font-medium">議員</b>（{span(D.C)}）、<b className="font-medium">村里長</b>（{span(D.V)}）、<b className="font-medium">公投</b>（全國性 {D.R.n} 案，{span(D.R)}）
        </li>
        <li>每一種都能看<b className="font-medium">縣市</b>和<b className="font-medium">鄉鎮市區</b>（368 個）；顏色可切成政黨、投票率（公投另有同意率）</li>
        <li>點開縣市或鄉鎮：前幾名得票、領先票數、<b className="font-medium">歷屆時間軸</b>（連續執政幾屆、換黨幾次）</li>
        <li>手機版：地圖在第一屏，明細放底部抽屜；深色模式、鍵盤操作都可以用</li>
      </ul>

      <h2 className={h2}>讀圖前要知道 · Notes</h2>
      <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
        <li>「換黨」是看當選人登記的政黨欄，不等於陣營真的變了（例：同一人從黨籍改登記無黨籍也算）。</li>
        <li>議員只計區域議員的政黨得票；原住民議員、原住民立委是另一張選票，不放進鄉鎮得票。村里長一個村里一場選舉，所以用占比呈現。</li>
        <li>台中、台南、高雄 2010 年縣市合併：縣市長與議員 2010 前的縣市邊界不同，地圖標灰色不比較；總統、立委、公投把合併前的縣與市加總。</li>
        {meta.caveats.map((c) => (
          <li key={c}>{c}</li>
        ))}
        <li>鄉鎮界是 2010 年版、經過簡化，之後的行政區微調沒反映；離島位置與大小是示意。</li>
      </ul>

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
          地圖邊界：
          <a href="https://github.com/g0v/twgeojson" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">g0v/twgeojson</a>
          （CC0 1.0，原始資料為內政部的行政區界線），已再簡化。
        </p>
        <p>個人興趣專案，資料處理用 Python，整理過程與驗證數字放在 GitHub 的 election-analysis 專案。</p>
      </ToolNote>
    </PageShell>
  );
}

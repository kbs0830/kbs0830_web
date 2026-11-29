import type { Metadata } from "next";
import Image from "next/image";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29（選舉地圖 MVP）：互動地圖是獨立的前端 App（public/apps/election-map/，資料 3.3 MB、按需載入），
// 這頁是它的入口＋說明＋資料出處。資料由 Python 專案（election-analysis）產生，整合計畫見該專案 docs/INTEGRATION_PLAN.md。
// 不用 iframe：全站 X-Frame-Options: DENY（同源也擋），所以用連結開。靜態 App 自己帶 noindex，索引只留這一頁。
const APP = "/apps/election-map/index.html";

export const metadata: Metadata = withShare({
  title: `台灣選舉地圖：縣市長、總統、立委、議員、村里長、公投（細到鄉鎮） · Election Map — ${OWNER_NAME}`,
  description: "1996–2026 台灣縣市長、總統、立委、議員、村里長選舉與全國性公投的互動地圖：政黨版圖、投票率、歷屆連續執政與換黨，可點進每個縣市看鄉鎮市區。資料來自中央選舉委員會開放資料。",
  alternates: { canonical: "/tools/election-map" },
});

const btn = "inline-flex items-center min-h-11 px-4 text-sm font-light text-(--accent) border border-(--border) rounded-sm hover:border-(--accent) transition-colors";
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

      <a href={APP} className="block mt-8 rounded-sm border border-(--border) overflow-hidden hover:border-(--accent) transition-colors" aria-label="開啟互動地圖">
        <Image
          src="/image/election/map-2026-mayor.png"
          alt="2026 縣市長選舉的台灣政治版圖：以當選人所屬政黨上色，離島另放在左側小圖"
          width={1400}
          height={1800}
          sizes="(max-width: 640px) 100vw, 640px"
          className="w-full h-auto"
          priority
        />
      </a>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={APP} className={btn}>開啟互動地圖 →</a>
        <span className="text-xs text-(--muted) font-light">約 1 MB（按需載入，首屏約 20 KB）· 手機可用</span>
      </p>

      <h2 className={h2}>可以看什麼 · What</h2>
      <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
        <li><b className="font-medium">縣市長</b>（1997/98–2026）、<b className="font-medium">總統</b>（1996–2024）、<b className="font-medium">立委</b>（區域 1995–2024，不分區政黨票 2008–2024）、<b className="font-medium">議員</b>（1998–2026）、<b className="font-medium">村里長</b>（2010 五都、2014–2026）、<b className="font-medium">公投</b>（全國性 21 案與 2022 修憲複決）</li>
        <li>每一種都能看<b className="font-medium">縣市</b>和<b className="font-medium">鄉鎮市區</b>（368 個）；顏色可切成政黨、投票率（公投另有同意率）</li>
        <li>點開縣市或鄉鎮：前幾名得票、領先票數、<b className="font-medium">歷屆時間軸</b>（連續執政幾屆、換黨幾次）</li>
        <li>手機版：地圖在第一屏，明細放底部抽屜</li>
      </ul>

      <h2 className={h2}>讀圖前要知道 · Notes</h2>
      <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
        <li>「換黨」是看當選人登記的政黨欄，不等於陣營真的變了（例：同一人從黨籍改登記無黨籍也算）。</li>
        <li>議員只計區域議員的政黨得票；原住民議員、原住民立委是另一張選票，不放進鄉鎮得票。村里長一個村里一場選舉，所以用占比呈現。</li>
        <li>台中、台南、高雄 2010 年縣市合併：縣市長與議員 2010 前的縣市邊界不同，地圖標灰色不比較；總統、立委、公投把合併前的縣與市加總。</li>
        <li>2026 的數字來自計票網站（2026-11-29 凌晨快照），不是中選會最終公告；村里長有 11 個村里尚未決定（同票待抽籤或投開票所未送完）。</li>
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

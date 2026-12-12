import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import SakuraList, { ForecastLinks, SakuraLead } from "@/features/sakura/components/SakuraList";
import SakuraDateCheck from "@/features/sakura/components/SakuraDateCheck";
import SakuraToday from "@/features/sakura/components/SakuraToday";
import { sakuraStations } from "@/features/koyo/lib/data";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 日本櫻花開花時間總覽（2026-12-02，流量第二輪③）：13 個城市的開花、滿開平年值（氣象廳 1991～2020），資料與算法在 features/sakura/lib/sakura.ts。
// 不做自己的預測：預測只放官方／權威機構的連結。
export const metadata: Metadata = withShare({
  title: `2027 日本櫻花什麼時候開？東京、大阪、福岡、京都、札幌、沖繩開花與滿開日（氣象廳平年值） · Sakura — ${OWNER_NAME}`,
  description: "2027 日本櫻花開花時間：福岡、大阪、東京、京都、名古屋、廣島、仙台、熊本、鹿兒島、函館、金澤、札幌、沖繩 13 個城市的開花日與滿開日（日本氣象廳平年值，1991～2020），建議賞櫻的日期區間，預測公布後去哪看。沖繩是寒緋櫻、北海道比東京晚約 5 週。",
  alternates: { canonical: "/tools/sakura" },
});

export default function SakuraPage() {
  const stations = sakuraStations();
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Sakura" title={<>日本櫻花開花時間</>} intro="2027 年的櫻花什麼時候開？先看氣象廳的平年值：13 個城市一城一列，開花日、滿開日、建議安排的日期，由早到晚排。">
      <ToolJsonLd href="/tools/sakura" />
      {/* 結論先行（2026-12-10）：今天福岡的櫻花狀態＋平年一句話放在最上面，預測公布狀態、日期檢查、列表都在後面 */}
      <div className="mb-8 space-y-3">
        <SakuraToday station={stations.find((s) => s.id === "fukuoka")!} />
        <SakuraLead className="" skipFukuoka />
      </div>
      <section className="mb-10 rounded-sm border border-(--border) p-4" aria-labelledby="sakura-forecast">
        <h2 id="sakura-forecast" className="text-sm font-normal text-(--text)">2027 年的預測還沒公布</h2>
        <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed text-pretty">
          下面是平年值（過去 30 年的平均），不是今年的預測。氣象廳只公布觀測紀錄與平年值，開花預測由民間氣象公司發布，通常年初開始公布、之後每週更新到開花（日期每家每年不同，以官網為準）：
        </p>
        <ForecastLinks />
      </section>
      <SakuraDateCheck stations={stations} />
      <SakuraList />
      <section className="mt-12 space-y-3 text-sm font-light text-(--text) leading-relaxed text-pretty" aria-labelledby="sakura-howto">
        <h2 id="sakura-howto" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          怎麼用這張表 · How to read
        </h2>
        <p>「建議安排」是滿開日前 3 天到後 4 天：開花後約一週花最漂亮，滿開後約一週開始落花。這是本站用平年值抓的粗略區間，不是官方說法；實際每年會前後差一週以上（2026 年東京比平年早 5 天、福岡晚 2 天、札幌早 13 天），出發前一個月再看預測調整。</p>
        <p>沖繩看的是寒緋櫻（1 月中旬開、2 月初滿開），跟本州的染井吉野是不同品種，3、4 月去已經過了。北海道晚得多：札幌平年 5/1 開花，比東京晚約 5 週；道東、道北的氣象廳測站看的是蝦夷山櫻，更晚。</p>
      </section>
      <ToolFaq href="/tools/sakura" />
      <ToolNote href="/tools/sakura" related={<RelatedPostsForTool href="/tools/sakura" inFold />}>
        <p>
          開花日、滿開日取自氣象廳「生物季節觀測」的平年日（1991～2020 年平均，2026-12-02 讀取）：
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_kaika.html" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">開花</a>、
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_mankai.html" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">滿開</a>。
          觀測站是各城市氣象台的標本木：福岡、東京、名古屋、廣島、京都、大阪、仙台、熊本、鹿兒島、函館、金澤、札幌，沖繩是那霸（寒緋櫻）。開花＝標本木上有 5～6 朵以上開花，滿開＝約 8 成以上的花苞開了。
        </p>
        <p>本站不做自己的開花預測，也不保證任何一年的日期；2026 年的實際日期取自氣象廳 2027 年開花頁的「昨年」欄。預測請看上面的官方／權威機構連結。賞櫻景點的開放時間與夜櫻活動請看各景點官網。</p>
      </ToolNote>
    </PageShell>
  );
}

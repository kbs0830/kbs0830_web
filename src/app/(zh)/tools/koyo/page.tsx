import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import KoyoTool from "@/features/koyo/components/KoyoTool";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { AUTUMN_STATIONS, FETCHED, JMA_INDEX, KOYO_YEARS, SHISHIN, SOURCES, STATIONS } from "@/features/koyo/lib/data";

// 2026-12-09 新工具「紅葉平年日」（工具挑題第 5 名；使用者：12～2 月是規劃春天賞櫻的時候，秋天內容明年 8 月前就位）。
// 資料：氣象廳「生物季節観測」平年日（1991～2020），scripts/gen-sakura-koyo.py 抓一次存成 features/koyo/data/data.json，網站不即時打氣象廳。
// 不做自己的預測：預測只放官方／權威機構連結。獨立頁（不併進 /tools/sakura）：搜尋意圖不同（楓葉見頃），sakura 頁正在調 title，混在一起會稀釋；
// 櫻花「你去的日期約幾分開」另外補在 /tools/sakura（SakuraDateCheck），共用同一份 data／status。
export const metadata: Metadata = withShare({
  title: `日本紅葉・楓葉時間表：你去的那天紅了沒？${AUTUMN_STATIONS.length} 個城市平年日（氣象廳） · Koyo — ${OWNER_NAME}`,
  description: `選城市、選你預計去日本的日期，馬上告訴你那天楓葉、銀杏是「快紅了、剛好、快掉光」。資料是日本氣象廳生物季節觀測的平年日（1991～2020 年平均）：${STATIONS.filter((s) => s.kaede?.color).length} 站楓葉紅葉日與落葉日、${STATIONS.filter((s) => s.ichou?.color).length} 站銀杏黃葉日與落葉日，東京、京都、大阪、福岡、札幌都有，附出處與查證日。平年日不是今年的預測。`,
  alternates: { canonical: "/tools/koyo" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Koyo"
      title={<>日本紅葉・楓葉時間表</>}
      intro="選城市、選你預計去的日期，看那天楓葉、銀杏是快紅了、剛好還是快掉光。資料是氣象廳的平年日（過去 30 年平均），不是今年的預測。"
    >
      <ToolJsonLd href="/tools/koyo" />
      <p className="text-xs text-(--muted) font-light">資料性質：氣象廳平年日（1991～2020 年平均），不是今年的預測 · 官方頁面 {FETCHED} 查證</p>
      {/* 佔位高度＝工具載入後的大約高度（useSearchParams 要包 Suspense） */}
      <Suspense fallback={<div className="min-h-[1100px] sm:min-h-[900px]" />}>
        <KoyoTool />
      </Suspense>
      <ToolFaq href="/tools/koyo" />
      <ToolNote related={<RelatedPostsForTool href="/tools/koyo" inFold />}>
        <p>
          紅葉、黃葉、落葉的日期來自日本氣象廳「生物季節観測」（{FETCHED} 讀取；平年＝1991～2020 年平均）：
          <a href={SOURCES.kaedeRed.url} target="_blank" rel="noopener noreferrer" className={link}>楓葉紅葉日</a>、
          <a href={SOURCES.kaedeFall.url} target="_blank" rel="noopener noreferrer" className={link}>楓葉落葉日</a>、
          <a href={SOURCES.ichoYellow.url} target="_blank" rel="noopener noreferrer" className={link}>銀杏黃葉日</a>、
          <a href={SOURCES.ichoFall.url} target="_blank" rel="noopener noreferrer" className={link}>銀杏落葉日</a>
          的頁面只列觀測日與「平年差」（氣象廳註明是跟 2020 年平年值的差），平年日是用「觀測日 − 平年差」算的，頁面上有 {KOYO_YEARS[0]}、{KOYO_YEARS[1]} 兩年，兩年算出來都一致才採用（
          <a href={JMA_INDEX} target="_blank" rel="noopener noreferrer" className={link}>氣象廳生物季節觀測首頁</a>）。觀測的定義依
          <a href={SHISHIN.url} target="_blank" rel="noopener noreferrer" className={link}>生物季節観測指針</a>。
        </p>
        <p>
          只收氣象廳有公布的地點與項目，沒有的不補、不拿鄰近城市代替。北海道部分地點的楓葉是代替品種，選到時頁面會註明。
          「最好看的幾天」是本站用平年日粗估，不是官方說法。本站不做紅葉預測，不保證任何一年的日期；賞楓景點的開放時間與夜間點燈請看各景點官網。
        </p>
        <p>
          春天想看櫻花，用{" "}
          <Link href="/tools/sakura" className={link}>日本櫻花開花時間</Link>
          ；出發前看目的地天氣與穿搭，用{" "}
          <Link href="/tools/japan-weather" className={link}>日本天氣與穿搭</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SakuraKoyoTool from "@/components/japan-sakura-koyo/SakuraKoyoTool";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";
import { FETCHED, JMA_INDEX, KOYO_YEARS, SHISHIN, SOURCES, STATIONS } from "@/lib/japan-sakura-koyo/data";

// 2026-12-09 新工具（工具挑題「紅葉平年日」擴大成櫻花＋紅葉；12～2 月正是台灣人規劃春天賞櫻的時候）。
// 資料：氣象廳「生物季節観測」平年日（1991～2020），scripts/gen-sakura-koyo.py 抓一次存成 lib/japan-sakura-koyo/data.json，網站不即時打氣象廳。
// 不做自己的預測：預測只放官方／權威機構連結。跟 /tools/sakura（13 城櫻花總覽，中英日）不同：這頁多紅葉／黃葉、58 站，而且能「用你的日期比」。
export const metadata: Metadata = withShare({
  title: `日本櫻花・紅葉時間表：你去的那天幾分開？58 個城市平年日（氣象廳） · Sakura & Koyo — ${OWNER_NAME}`,
  description: `選城市、選你預計去日本的日期，馬上告訴你那天大約是櫻花「滿開後幾天、約幾分開」，或楓葉、銀杏「快紅了、剛好、快掉光」。資料是日本氣象廳生物季節觀測的平年日（1991～2020 年平均）：${STATIONS.filter((s) => s.sakura).length} 站櫻花開花與滿開、${STATIONS.filter((s) => s.kaede).length} 站楓葉紅葉與落葉、${STATIONS.filter((s) => s.ichou).length} 站銀杏黃葉與落葉，附出處與查證日。平年日不是今年的預測。`,
  alternates: { canonical: "/tools/japan-sakura-koyo" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Sakura & Koyo"
      title={<>櫻花・紅葉時間表</>}
      intro="選城市、選你預計去的日期，看那天大約是櫻花滿開後幾天、約幾分開，或楓葉、銀杏剛好還是快掉光。資料是氣象廳的平年日（過去 30 年平均），不是今年的預測。"
    >
      <ToolJsonLd href="/tools/japan-sakura-koyo" />
      <p className="text-xs text-(--muted) font-light">官方頁面查證日：{FETCHED}</p>
      {/* 佔位高度＝工具載入後的大約高度（useSearchParams 要包 Suspense） */}
      <Suspense fallback={<div className="min-h-[1100px] sm:min-h-[900px]" />}>
        <SakuraKoyoTool />
      </Suspense>
      <ToolFaq href="/tools/japan-sakura-koyo" />
      <ToolNote>
        <p>
          數字全部來自日本氣象廳「生物季節観測」（{FETCHED} 讀取；平年＝1991～2020 年平均）：
          <a href={SOURCES.bloom.url} target="_blank" rel="noopener noreferrer" className={link}>櫻花開花</a>、
          <a href={SOURCES.full.url} target="_blank" rel="noopener noreferrer" className={link}>櫻花滿開</a>
          的頁面直接有「平年日」欄；
          <a href={SOURCES.kaedeRed.url} target="_blank" rel="noopener noreferrer" className={link}>楓葉紅葉日</a>、
          <a href={SOURCES.kaedeFall.url} target="_blank" rel="noopener noreferrer" className={link}>楓葉落葉日</a>、
          <a href={SOURCES.ichoYellow.url} target="_blank" rel="noopener noreferrer" className={link}>銀杏黃葉日</a>、
          <a href={SOURCES.ichoFall.url} target="_blank" rel="noopener noreferrer" className={link}>銀杏落葉日</a>
          的頁面只列觀測日與「平年差」（氣象廳註明是跟 2020 年平年值的差），平年日是用「觀測日 − 平年差」算的，頁面上有 {KOYO_YEARS[0]}、{KOYO_YEARS[1]} 兩年，兩年算出來都一致才採用（
          <a href={JMA_INDEX} target="_blank" rel="noopener noreferrer" className={link}>氣象廳生物季節觀測首頁</a>）。觀測的定義依
          <a href={SHISHIN.url} target="_blank" rel="noopener noreferrer" className={link}>生物季節観測指針</a>。
        </p>
        <p>
          只收氣象廳有公布的地點與項目，沒有的不補、不拿鄰近城市代替。北海道、沖繩的櫻花品種不同，北海道部分地點的楓葉是代替品種，選到時頁面會註明。
          「約幾分開」「最好看的幾天」是本站用平年日粗估，不是官方說法。本站不做開花或紅葉預測，不保證任何一年的日期；賞花景點的開放時間與夜櫻活動請看各景點官網。
        </p>
        <p>
          只看櫻花、想比較 13 個熱門城市，用{" "}
          <Link href="/tools/sakura" className={link}>日本櫻花開花時間</Link>
          ；出發前看目的地天氣與穿搭，用{" "}
          <Link href="/tools/japan-weather" className={link}>日本天氣與穿搭</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}

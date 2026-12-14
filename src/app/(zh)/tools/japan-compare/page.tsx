import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanCompare from "@/features/japan-compare/components/JapanCompare";
import { buildCompareCities } from "@/features/japan-compare/lib/data";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { AIR_SCHEDULE_UPDATED, AIR_SCHEDULE_WINDOW_TO } from "@/features/airport-distance/lib/air-schedule";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-14：春節／228 去日本哪個城市比較器。氣候常年值（features/japan-weather）、直飛表定（TDX，public/air-schedule）、日本假期（jp-holidays、leave-planner）、匯率（/api/jpy-rate）全是站上現有資料，不新增外部 API。
export const metadata: Metadata = withShare({
  title: `春節、228 去日本哪個城市？福岡、札幌、大阪並排比較 · Japan City Compare — ${OWNER_NAME}`,
  description: "選出發日期（預設 2027 年春節）和 2～3 個日本城市，並排比較那個月的常年氣溫、下雨天數、穿什麼、台灣各機場（桃園、高雄、松山、台中）的直飛表定班次、日本連假人潮與日幣匯率，最後產生可以下載分享的比較卡。氣候是常年值不是預報。",
  alternates: { canonical: "/tools/japan-compare" },
});

export default function Page() {
  const cities = buildCompareCities();
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Japan City Compare" title={<>春節、228 去日本哪個城市</>} intro="選日期和 2～3 個城市並排看：那個月通常多冷、會不會下雨、穿什麼、從高雄或台北有沒有直飛、日本是不是連假人潮、日幣現在多少。預設是 2027 年春節的福岡、札幌、大阪。">
      <ToolJsonLd href="/tools/japan-compare" />
      <JapanCompare cities={cities} scheduleUpdated={AIR_SCHEDULE_UPDATED} scheduleTo={AIR_SCHEDULE_WINDOW_TO} />
      <ToolFaq href="/tools/japan-compare" />
      <ToolNote related={<RelatedPostsForTool href="/tools/japan-compare" inFold />}>
        <p>
          氣候數字是「常年值」：札幌、沖繩、京都、名古屋、廣島、仙台、熊本、鹿兒島、函館、金澤用日本氣象廳平年値（1991～2020 年的 30 年平均），福岡、大阪、東京用 Open-Meteo 歷史天氣（ERA5 再分析）2015～2024 年的月平均，跟氣象站實測會差一兩度。
          它說的是「這個月通常如何」，不是你出發那幾天的預報。下雨天數是日降水量 1 mm 以上的天數。行程跨月時以行程正中間那天所在的月份計。
        </p>
        <p>
          直飛班次取自交通部 TDX 的航空國際航線表定（{AIR_SCHEDULE_UPDATED} 更新），換算成每週平均起飛班數，只算台灣出發的去程；表定不等於有票，春節期間尚未公布的班表與加班機也不在裡面。
          日本人潮用祝日法計算的連休，加上黃金週、お盆、年末年始、シルバーウィーク，日本全國一組日期；台灣官方連假取自人事行政總處的辦公日曆。匯率來自本站日幣換匯比價的各銀行官方牌價，是參考價。
        </p>
      </ToolNote>
    </PageShell>
  );
}

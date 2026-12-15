import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanCompare from "@/features/japan-compare/components/JapanCompare";
import { buildCompareCities } from "@/features/japan-compare/lib/data";
import { COMPARE_TEXT } from "@/features/japan-compare/lib/text";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { AIR_SCHEDULE_UPDATED, AIR_SCHEDULE_WINDOW_TO } from "@/features/airport-distance/lib/air-schedule";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-15）：中文版と同じツール本体に locale="ja" を渡す。データは同じサイト内のデータ（平年値・TDX の運航予定・日本の祝日・円レート）で、新しい外部 API はない。
export const metadata: Metadata = withShare({
  title: `春節・228連休、日本のどの都市に行く？福岡・札幌・大阪を並べて比較 — ${OWNER_NAME}`,
  description: "出発日（初期設定は2027年の春節）と2〜3都市を選んで、その月の平年の気温・雨の日数・服装、台湾の空港（桃園・高雄・松山・台中）からの直行便の週あたり便数、日本の連休・混雑期、円レートを並べて比較。ダウンロードできる比較カードつき。気候は平年値で予報ではありません。",
  alternates: { canonical: "/ja/tools/japan-compare" },
});

export default function JapaneseJapanComparePage() {
  const t = COMPARE_TEXT.ja;
  const cities = buildCompareCities("ja");
  return (
    <PageShell locale="ja" narrow backHref="/ja/tools" backLabel={t.backLabel} eyebrow={t.eyebrow} title={<>{t.title}</>} intro={t.intro}>
      <ToolJsonLd href="/tools/japan-compare" locale="ja" />
      <JapanCompare cities={cities} scheduleUpdated={AIR_SCHEDULE_UPDATED} scheduleTo={AIR_SCHEDULE_WINDOW_TO} locale="ja" />
      <ToolFaq href="/tools/japan-compare" locale="ja" />
      <ToolNote locale="ja">
        <p>
          気候の数字は「平年値」です。札幌・沖縄・京都・名古屋・広島・仙台・熊本・鹿児島・函館・金沢は気象庁の平年値（1991〜2020年の30年平均）、福岡・大阪・東京はOpen-Meteoの過去の気象データ（ERA5再解析）の2015〜2024年の月平均を使っており、観測所の実測値とは1〜2度ずれることがあります。
          「その月はふつうどうか」を表すもので、出発する日の予報ではありません。雨の日数は日降水量1mm以上の日数です。旅程が月をまたぐときは、旅程の中日が属する月で数えます。
        </p>
        <p>
          直行便の便数は、台湾の交通部（TDX）が公表する国際線の運航予定（{AIR_SCHEDULE_UPDATED}更新）を週あたりの平均出発便数に換算したもので、台湾発の往路だけを数えています。運航予定は座席の確保を意味せず、まだ公表されていない春節のダイヤや臨時便は含みません。
          日本の混雑は、祝日法から計算した連休に、ゴールデンウィーク・お盆・年末年始・シルバーウィークを加えたもので、日本全国同じ日程です。台湾の公式連休は、行政院人事行政総処の公式カレンダーによります。為替レートは、当サイトの円レート比較にある各銀行の公式レートで、参考価格です。
        </p>
      </ToolNote>
    </PageShell>
  );
}

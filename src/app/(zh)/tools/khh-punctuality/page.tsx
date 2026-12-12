import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import KhhPunctualityView from "@/features/khh-punctuality/components/KhhPunctualityView";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-12：小港機場準點率（工具盤點 N4，使用者標「先做」）。資料是本站自己累積的小港起降看板記錄（data/airport-delays.json，2026-11-25 起），
// 不另外抓任何外部資料。算法與口徑在 features/khh-punctuality/lib/punctuality.ts。
// Cache Components：標題與說明是外殼；數字在 <Suspense> 裡，每次請求現讀記錄檔（內容元件第一行 connection()）。
export const metadata: Metadata = withShare({
  title: `小港機場準點率：哪家航空、哪條日本線最準時？延誤與取消統計 · KHH On-time — ${OWNER_NAME}`,
  description:
    "用本站自己累積的小港機場（高雄 KHH）起降看板記錄，算最近最多 30 天各航空公司、各航點的準點率、平均延誤與取消率，特別整理日本線與福岡線。白話結論加排名圖，可以切換高到低、低到高；班次太少的標樣本不足、不排名，準點定義（晚 15 分鐘內）寫在頁面上。",
  alternates: { canonical: "/tools/khh-punctuality" },
});

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · KHH On-time"
      title={<>小港機場準點率</>}
      intro="從高雄小港機場起飛、降落的班機，哪家航空、哪個航點最準時？用本站自己記下來的起降看板，算準點率、平均延誤和取消率，日本線與福岡另外列出。"
    >
      <ToolJsonLd href="/tools/khh-punctuality" />
      <Suspense fallback={<LoadingBlock label="計算準點率中…" minHeight={640} />}>
        <KhhPunctualityView />
      </Suspense>
      <ToolFaq href="/tools/khh-punctuality" />
      <ToolNote>
        <p>
          資料來源：高雄國際航空站的即時航班看板。官方網站只顯示「今天」，不留歷史，所以本站每 20 分鐘記一次，同一班同一天只留最後看到的狀態（已起飛、已抵達、取消）；
          這是本站自己累積的記錄，從 2026-11-25 開始，不是官方統計，也不是航空公司公布的準點率。看板偶爾抓不到時那一輪不記，個別班次可能漏記；樣本不足的航點與航空公司不排名。
        </p>
        <p>
          準點的定義：實際（或預計）時間比表定時間晚 15 分鐘以內，含提早；晚超過 15 分鐘算延誤，取消不算準點，是航空業常用的 D15 慣例。準點率＝準點班次 ÷（已飛完的班次＋取消的班次）。
          平均延誤是有飛的班次平均晚幾分鐘，提早的算 0。出發與抵達合併計算，不預測、不推薦哪一班；天氣、機場塞車、前一班晚到都會影響，這頁只描述過去記到的事實。
        </p>
      </ToolNote>
    </PageShell>
  );
}

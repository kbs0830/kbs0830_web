import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import SnowFestivalBody from "@/features/sapporo-snow-festival/components/SnowFestivalBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：內容與官方來源在 features/sapporo-snow-festival/lib/sapporo-snow-festival.ts（日期只寫官網讀到的，標查證日）
export const metadata: Metadata = withShare({
  title: `2027 札幌雪祭日期｜春節連假重疊 7 天、北海道 2 月穿什麼 — ${OWNER_NAME}`,
  description: "2027 札幌雪祭 2/4～2/11（官網），台灣春節連假 2/4～2/10 整段重疊；日本當週不放假。附札幌 12～2 月氣溫與穿著、日出日落、從台灣飛新千歲與到市區怎麼去，標資料查證日。",
  alternates: { canonical: "/tools/sapporo-snow-festival" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Sapporo Snow Festival 2027" title={<>2027 <span className="whitespace-nowrap">札幌雪祭</span> × 春節連假</>} intro="雪祭 2/4～2/11、春節連假 2/4～2/10，整段重疊。日期、北海道 12～2 月穿什麼、從台灣怎麼飛，手機一欄看完。">
      <ToolJsonLd href="/tools/sapporo-snow-festival" />
      <SnowFestivalBody />
      <ToolFaq href="/tools/sapporo-snow-festival" />
      <ToolNote>
        <p>雪祭日期只寫さっぽろ雪まつり官網讀到的；官網目前各會場的詳細內容還是 2026 年的，說 12 月中旬起更新，所以雪像、活動、時間這裡不寫。春節日期取自行政院人事行政總處公布的 2027 年辦公日曆（本站另以媒體轉述核對），日本國定假日依內閣府。天氣是氣象廳平年值，不是預報。日期若有調整以官網為準。</p>
      </ToolNote>
    </PageShell>
  );
}

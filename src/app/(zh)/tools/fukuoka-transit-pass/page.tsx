import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import TransitPassCalc from "@/features/fukuoka-transit-pass/components/TransitPassCalc";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED } from "@/features/fukuoka-transit-pass/data/fares";

// 2026-12-12 新工具：福岡市內交通票券划算嗎（12/10 工具盤點報告 N7）。價格全是官網讀到的靜態資料（features/fukuoka-transit-pass/data/fares.ts，每個附出處與查證日），
// 不呼叫外部 API；計算在 features/fukuoka-transit-pass/lib/compare.ts（有單元測試）。只有中文版。
export const metadata: Metadata = withShare({
  title: `福岡交通票券划算嗎？地下鐵一日券、觸碰封頂、FUKUOKA TOURIST CITY PASS 比較 — ${OWNER_NAME}`,
  description: "輸入今天在福岡搭幾趟地下鐵、巴士、要不要去太宰府，直接告訴你單買、地下鐵 1 日券、觸碰支付 640 日圓封頂、西鐵巴士 1 日券、FUKUOKA TOURIST CITY PASS 哪個划算。價格附官方出處與查證日。",
  alternates: { canonical: "/tools/fukuoka-transit-pass" },
});

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Fukuoka transit"
      title={<>福岡交通票券划算嗎</>}
      intro="輸入今天搭幾趟地下鐵、巴士，要不要去太宰府，直接看單買、一日券、觸碰支付封頂、觀光通票哪個划算。"
    >
      <ToolJsonLd href="/tools/fukuoka-transit-pass" />
      <p className="text-xs font-light text-(--muted)">官方價格查證日：{CHECKED}</p>
      <TransitPassCalc />
      <ToolFaq href="/tools/fukuoka-transit-pass" />
      <ToolNote related={<RelatedPostsForTool href="/tools/fukuoka-transit-pass" inFold />}>
        <p>
          價格只寫官方網站讀到的數字：福岡市交通局（普通券、1 日乘車券、タッチ決済 1 日上限）、西日本鉄道（福岡市內 1 日フリー乗車券、福岡（天神）〜太宰府運賃）、GO FUKUOKA（FUKUOKA TOURIST CITY PASS）。每個價格的網址在結果裡點開就看得到。價格會調整（西鐵電車 2026-04-01 才改過運賃），買之前請再看一次官網。
        </p>
        <p>沒有放 FUKUOKA 1DAY PASS 與太宰府ライナーバス「旅人」券：官網沒找到能說明範圍的頁面，或這個工具沒有可比較的行程，查不到官方說明的票就不列。巴士單程票價依距離，沒有單一官方數字，所以由你自己填。</p>
      </ToolNote>
    </PageShell>
  );
}

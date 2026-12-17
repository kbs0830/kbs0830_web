import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import ParcelCalc from "@/features/tw-jp-parcel/components/ParcelCalc";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED } from "@/features/tw-jp-parcel/data/rates";

// 2026-12-12 新工具：台灣寄日本包裹運費比較（12/10 工具盤點報告 N9，只做台灣寄日本）。價格全是中華郵政官網讀到的靜態資料
// （features/tw-jp-parcel/data/rates.ts，每個附出處與查證日），不呼叫外部 API；計算在 features/tw-jp-parcel/lib/compare.ts（有單元測試）。只有中文版。
export const metadata: Metadata = withShare({
  title: `台灣寄日本包裹運費比較：EMS、航空、海運、e 小包 — ${OWNER_NAME}`,
  description: "輸入包裹重量，直接比較台灣寄日本的 EMS 國際快捷、國際航空包裹、水陸（海運）包裹、國際 e 小包各要多少錢、幾天到、限重多少，標出最便宜與最快；附日本 1 萬日圓免稅與禁寄品提醒。價格取自中華郵政官網並標查證日。",
  alternates: { canonical: "/tools/tw-jp-parcel" },
});

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Taiwan to Japan parcel"
      title={<>台灣寄日本包裹運費</>}
      intro="輸入包裹重量，看 EMS、航空、海運、e 小包各要多少錢、幾天到，哪個最便宜、哪個最快。"
    >
      <ToolJsonLd href="/tools/tw-jp-parcel" />
      <p className="text-xs font-light text-(--muted)">資料日期：{CHECKED} 查證 · 來源：中華郵政官網（郵資）、日本稅關（關稅規則）</p>
      <ParcelCalc />
      <ToolFaq href="/tools/tw-jp-parcel" />
      <ToolNote related={<RelatedPostsForTool href="/tools/tw-jp-parcel" inFold />}>
        <p>
          價格與天數只寫中華郵政官網讀到的數字（國際航空包裹、水陸包裹、國際快捷、國際 e 小包），關稅規則取自日本稅關官網；每個數字的出處網址在結果裡點開就看得到。官網資費表不含每月公告的緊急情況附加費，費率也會調整，寄之前請再看一次官網或問郵局。
        </p>
        <p>
          沒有放的：日本的陸空聯運（SAL）官網寫「無」；EMS 日本沒有獨立資費頁，這裡依官網分組用「亞洲其他國家（地區）」的商品價（推定）；民營快遞沒有公開價目，不列。日本寄台灣的方向不在這個工具。
        </p>
      </ToolNote>
    </PageShell>
  );
}

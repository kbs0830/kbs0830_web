import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import JapanNewYearBody from "@/components/tools/JapanNewYearBody";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：內容與官方來源在 lib/tools/japan-new-year.ts；2026-12-06 版面改成時間軸（健檢包 D）
export const metadata: Metadata = withShare({
  title: `日本年末年始 2026–27｜12/29–1/3 店家有開嗎、電車、銀行、初詣 — ${OWNER_NAME}`,
  description: "日本跨年（12/29–1/3）官廳、銀行、郵局、電車、百貨超商、神社初詣怎麼安排：一句總結＋日期 × 業別時間軸，點一天看細節，法令與官方公告標出處，今年還沒公告的標清楚，標資料查證日。",
  alternates: { canonical: "/tools/japan-new-year" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Japan New Year" title={<>日本年末年始</>} intro="12/29 到 1/3 日本店家有開嗎、電車怎麼跑、銀行郵局何時休？一張表看哪天哪類休息，點日期看細節與官方出處。">
      <ToolJsonLd href="/tools/japan-new-year" />
      <JapanNewYearBody />
      <ToolFaq href="/tools/japan-new-year" />
      <ToolNote>
        <p>這頁只寫在官方頁面與法令原文讀到的內容：官廳與銀行的休日來自法令，太宰府天滿宮與福岡市地下鐵取自官方公告。標「去年公告」的是 2025–26 的做法，只能當參考；標「請查官方」的是我沒讀到今年公告的項目，沒有用猜的補。鐵路、郵局、店家的公告多在 12 月中旬才出，出發前請再看一次官方頁面。</p>
      </ToolNote>
    </PageShell>
  );
}

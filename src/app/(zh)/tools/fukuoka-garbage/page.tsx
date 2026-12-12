import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import GarbageGuide from "@/features/fukuoka-garbage/components/GarbageGuide";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-12 新工具：福岡垃圾怎麼丟（12/10 工具盤點報告）。官方沒有可再利用的品項資料，所以只做「分類總覽＋收集規則」，
// 事實全來自 features/fukuoka-garbage/data/rules.ts（每項附官網網址與查證日）；2027-02-01 起新增プラスチック分別，rules.test.ts 到期會提醒。只有中文版。
export const metadata: Metadata = withShare({
  title: `福岡垃圾怎麼丟？四個分類、收集時間、指定袋、粗大ごみ預約 — ${OWNER_NAME}`,
  description: "福岡市家庭垃圾分類總覽：可燃、不可燃、空瓶寶特瓶、大型垃圾各多久收一次、幾點拿出去、用哪種指定袋，以及粗大ごみ怎麼預約。內容來自福岡市官網並附出處，預告 2027 年 2 月新增プラスチック分別。",
  alternates: { canonical: "/tools/fukuoka-garbage" },
});

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Fukuoka garbage"
      title={<>福岡垃圾怎麼丟</>}
      intro="福岡市家庭垃圾分四類：幾點拿出去、多久收一次、用哪種指定袋，大型垃圾怎麼預約。"
    >
      <ToolJsonLd href="/tools/fukuoka-garbage" />
      <GarbageGuide />
      <ToolFaq href="/tools/fukuoka-garbage" />
      <ToolNote related={<RelatedPostsForTool href="/tools/fukuoka-garbage" inFold />}>
        <p>內容是福岡市官網（家庭ごみの出し方、燃えるごみ、燃えないごみ、空きびん・ペットボトル、粗大ごみ、プラスチック分別）的頁面文字，用自己的話改寫，每個分類下面有原頁連結。各地區的收集日、行政區的細項與例外，請以官網與你住的區公所為準。</p>
        <p>沒有做品項查詢、也沒有拍照辨識：官方的品項明細只在 PDF，沒有開放再利用的授權；查品項請用官方手冊與「ごみしるべ」。</p>
      </ToolNote>
    </PageShell>
  );
}

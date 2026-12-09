import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import IntercityBody from "@/features/japan-intercity/components/IntercityBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { ROUTES } from "@/features/japan-intercity/lib/japan-intercity";

// 2026-12-08 新工具挑題第 4 名：日本城市間交通時間（給台灣旅客）。資料與官方出處在 features/japan-intercity/lib/japan-intercity.ts。
// 只有中文版：目標讀者是從台灣去日本自由行的人（跟機場到市區一樣，日本人不需要）。
export const metadata: Metadata = withShare({
  title: `日本城市間交通時間｜東京到大阪、大阪到京都、博多到熊本要多久 — ${OWNER_NAME}`,
  description: `台灣旅客常走的 ${ROUTES.length} 條日本城市間路線：東京到大阪新幹線約 2 小時 30 分、大阪到京都 JR 新快速約 30 分、博多到熊本約 35 分、札幌到小樽約 40 分。每條寫坐什麼車、大約多久、班次多不多、官方票價，附 JR 各社官方出處與查證日。`,
  alternates: { canonical: "/tools/japan-intercity" },
});

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Intercity"
      title={<>日本城市間交通時間</>}
      intro={`東京到大阪坐新幹線約 2 小時 30 分；關西四城之間 20～50 分鐘；札幌到函館要將近 4 小時。${ROUTES.length} 條路線放在同一把尺上比長短。`}
    >
      <ToolJsonLd href="/tools/japan-intercity" />
      <IntercityBody />
      <ToolFaq href="/tools/japan-intercity" />
      <ToolNote>
        <p>
          時間是在各鐵路公司官方檢索或時刻表上，看 2026-12-11（週五）10～12 點出發那幾班的實際分鐘數，寫成「約」；票價只寫官方系統或官網上看得到的數字，新幹線與 JR
          特急寫普通車指定席。用到的官方來源：JR 西日本マイ・ダイヤ、JR 東日本時刻表、JR 北海道時刻・運賃檢索、富士急、近鐵、小田急、JR 九州。
        </p>
        <p>沒查到官方數字的不寫：近鐵兩條的班次、阪急與京阪、高速巴士的時間與票價。不判斷 JR Pass 划不划算。班次與票價會調整（JR 每年 3 月改點），出發前請用官方查詢確認。</p>
      </ToolNote>
    </PageShell>
  );
}

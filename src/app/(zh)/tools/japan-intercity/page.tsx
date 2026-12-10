import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import IntercityBody from "@/features/japan-intercity/components/IntercityBody";
import DayTripsBody from "@/features/travel-guides/components/DayTripsBody";
import Tabs from "@/shared/ui/Tabs";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { ROUTES } from "@/features/japan-intercity/lib/japan-intercity";

// 2026-12-08 新工具挑題第 4 名：日本城市間交通時間（給台灣旅客）。資料與官方出處在 features/japan-intercity/lib/japan-intercity.ts。
// 只有中文版：目標讀者是從台灣去日本自由行的人（跟機場到市區一樣，日本人不需要）。
// 2026-12-10 小工具整理：福岡一日遊交通（原 /tools/fukuoka-day-trips）併進來當 #fukuoka 分頁——問的是同一件事「從 A 到 B 坐什麼、多久」，
// 近距離版本；中文舊網址在 next.config.ts 轉過來，英文版一日遊頁先留著（這頁還沒有英文版），兩份問答併成一份。
export const metadata: Metadata = withShare({
  title: `日本城市間交通時間｜東京到大阪、大阪到京都、博多到熊本要多久 — ${OWNER_NAME}`,
  description: `台灣旅客常走的 ${ROUTES.length} 條日本城市間路線：東京到大阪新幹線約 2 小時 30 分、大阪到京都 JR 新快速約 30 分、博多到熊本約 35 分、札幌到小樽約 40 分。每條寫坐什麼車、大約多久、班次多不多、官方票價，附 JR 各社官方出處與查證日；另有福岡一日遊分頁：博多到太宰府、柳川、門司港、糸島怎麼去。`,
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
      <Tabs
        syncHash
        label="城市間交通與福岡一日遊"
        items={[
          {
            key: "intercity",
            label: "城市間",
            labelEn: "Intercity",
            panel: (
              <div className="space-y-8">
                <IntercityBody />
                <ToolNote>
                  <p>
                    時間是在各鐵路公司官方檢索或時刻表上，看 2026-12-11（週五）10～12 點出發那幾班的實際分鐘數，寫成「約」；票價只寫官方系統或官網上看得到的數字，新幹線與 JR
                    特急寫普通車指定席。用到的官方來源：JR 西日本マイ・ダイヤ、JR 東日本時刻表、JR 北海道時刻・運賃檢索、富士急、近鐵、小田急、JR 九州。
                  </p>
                  <p>沒查到官方數字的不寫：近鐵兩條的班次、阪急與京阪、高速巴士的時間與票價。不判斷 JR Pass 划不划算。班次與票價會調整（JR 每年 3 月改點），出發前請用官方查詢確認。</p>
                </ToolNote>
              </div>
            ),
          },
          {
            key: "fukuoka",
            label: "福岡一日遊",
            labelEn: "Fukuoka day trips",
            panel: (
              <div className="space-y-8">
                <div>
                  <p className="mb-4 text-sm font-light leading-relaxed text-(--muted) text-pretty">太宰府、柳川、門司港、糸島，從博多或天神怎麼去、大約多久。一地一張卡片，手機一欄看完。</p>
                  <DayTripsBody sortId="trips-sort" />
                </div>
                <ToolNote>
                  <p>時間與路線只寫在官方頁面（西鐵、福岡市觀光、太宰府市）讀到的；票價與部分區間時間沒讀到，所以不寫數字，只放官方查詢連結。班次與票價會調整，出發前請用官方的時刻與票價查詢確認。</p>
                </ToolNote>
              </div>
            ),
          },
        ]}
      />
      <ToolFaq href="/tools/japan-intercity" />
    </PageShell>
  );
}

import type { Metadata } from "next";
import PageShell from "@/shared/layout/PageShell";
import DayTripsBody from "@/features/travel-guides/components/DayTripsBody";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：內容與官方來源在 features/travel-guides/lib/japan-travel-guides.ts
export const metadata: Metadata = withShare({
  title: `福岡一日遊交通｜博多到太宰府、柳川、門司港怎麼去 — ${OWNER_NAME}`,
  description: "從博多、天神到太宰府、柳川、門司港、糸島怎麼去：交通方式、大約時間、適合半天或一天，每張卡片附官方來源與標資料更新日。",
  alternates: { canonical: "/tools/fukuoka-day-trips" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Fukuoka Day Trips" title={<>福岡一日遊交通</>} intro="太宰府、柳川、門司港、糸島，從博多或天神怎麼去、大約多久。一地一張卡片，手機一欄看完。">
      <ToolJsonLd href="/tools/fukuoka-day-trips" />
      <DayTripsBody />
      <ToolFaq href="/tools/fukuoka-day-trips" />
      <ToolNote>
        <p>時間與路線只寫在官方頁面（西鐵、福岡市觀光、太宰府市）讀到的；票價與部分區間時間沒讀到，所以不寫數字，只放官方查詢連結。班次與票價會調整，出發前請用官方的時刻與票價查詢確認。</p>
      </ToolNote>
    </PageShell>
  );
}

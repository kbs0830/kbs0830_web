import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import YenCard from "@/components/tools/YenCard";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：日圓速算卡。頁面本身靜態，牌價由 client 讀 /api/jpy-rate（10 分鐘快取），圖卡在瀏覽器畫成 PNG
export const metadata: Metadata = withShare({
  title: `日圓換台幣速算表：今天的匯率對照圖卡，可存成手機桌布 · Yen Card — ${OWNER_NAME}`,
  description: "用今天各銀行最優惠的日幣現金賣出價，做一張日圓標價換台幣、台幣換日圓的對照表，下載成 PNG 存成手機桌布，在日本看標價不用再開計算機。",
  alternates: { canonical: "/tools/yen-card" },
});

export default function Page() {
  return (
    <PageShell backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Yen Card" title={<>日圓速算卡</>} intro="今天的匯率做成一張手機桌布：¥100 到 ¥20,000 的標價是幾塊台幣，手上的台幣大概換多少日圓。">
      <ToolJsonLd href="/tools/yen-card" />
      <YenCard />
      <ToolFaq href="/tools/yen-card" />
      <ToolNote>
        <p>
          匯率是 5 家銀行（台灣銀行、玉山、兆豐、永豐、華南）現金賣出價裡最低的那一家，跟{" "}
          <Link href="/tools/jpy" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            日幣換匯比價
          </Link>{" "}
          同一份資料。圖卡在你的瀏覽器裡畫成 PNG，不會上傳。字型用系統內建的，不同手機看到的字形可能略有差別。
        </p>
        <p>圖卡存下來之後匯率就固定了，出發前一天重新做一張比較準；實際換匯、刷卡的價格以當下為準。</p>
      </ToolNote>
    </PageShell>
  );
}

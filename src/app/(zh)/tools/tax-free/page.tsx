import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TaxFreeCalc from "@/components/tools/TaxFreeCalc";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：日本免稅（退稅）試算。2026-11-01 起改成リファンド方式，規則依據在 lib/tools/japan-tax.ts
export const metadata: Metadata = withShare({
  title: `日本退稅怎麼算？2026 年 11 月新制免稅試算：5,000 日圓門檻、90 天期限 · Tax Free — ${OWNER_NAME}`,
  description: "日本免稅購物 2026 年 11 月起改成「先付含稅、出境時海關確認後退稅」。輸入購買金額，算出有沒有達到稅抜 5,000 日圓門檻、預計退多少、海關確認的期限是哪天。",
  alternates: { canonical: "/tools/tax-free" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Tax Free" title={<>日本退稅試算</>} intro="2026 年 11 月起日本免稅改成先付含稅價、出境時再退。輸入買了多少，算算能退多少、什麼時候前要辦。">
      <ToolJsonLd href="/tools/tax-free" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[832px] sm:min-h-[584px]" />}>
        <TaxFreeCalc />
      </Suspense>
      <ToolFaq href="/tools/tax-free" />
      <ToolNote>
        <p>
          規則依據國稅庁「輸出物品販売場制度のリファンド方式への見直し」及其 Q&amp;A（令和 8 年 11 月 1 日起實施）：同一位旅客、同一家店、同一天的稅抜合計滿 5,000 日圓；購買日翌日起 90 天內從出境的機場或港口讓海關確認；別送的商品拿不到退稅。
          舊制的一般物品／消耗品分類與消耗品 50 萬日圓上限，整理自民間解說，國稅庁 Q&amp;A 沒有逐項確認。制度可能再調整，一切以國稅庁最新公告與店家說明為準。
        </p>
        <p>
          這裡只算消費稅本身；店家或退稅業者可能另收手續費，實際退回金額會比較少。含稅金額反推稅抜時，小數的處理可能跟店家差 1 日圓，剛好卡在門檻時以收據為準。台幣換算用今天最優惠的現金賣出價（詳細比價在{" "}
          <Link href="/tools/jpy" className={link}>
            日幣換匯比價
          </Link>
          ）。
        </p>
        <p>
          一般的稅抜／稅込換算看{" "}
          <Link href="/tools/japan-tax" className={link}>
            日本消費稅
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}

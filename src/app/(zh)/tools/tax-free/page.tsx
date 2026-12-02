import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TaxFreeCalc from "@/components/tools/TaxFreeCalc";
import TaxFreeRules from "@/components/tools/TaxFreeRules";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：日本免稅（退稅）試算。2026-11-01 起改成リファンド方式，規則依據在 lib/tools/japan-tax.ts
export const metadata: Metadata = withShare({
  title: `日本退稅 2026 新制試算：門檻 5,000 日圓、先付含稅、90 天期限 · Tax Free — ${OWNER_NAME}`,
  description: "日本退稅 2026 年 11 月新制試算：改成先付含稅價、出境時海關確認後才退稅。多筆金額加總，算出有沒有達到稅抜 5,000 日圓門檻、預計退多少、換算台幣，以及 90 天海關確認期限。附舊制新制對照與国税庁官方來源。",
  alternates: { canonical: "/tools/tax-free" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Tax Free" title={<>日本退稅試算</>} intro="2026 年 11 月起日本免稅改成先付含稅價、出境時再退。同一家店同一天買的金額一筆一筆輸入，馬上看到有沒有過門檻、能退多少、哪天前要辦。">
      <ToolJsonLd href="/tools/tax-free" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[832px] sm:min-h-[584px]" />}>
        <TaxFreeCalc />
      </Suspense>
      <TaxFreeRules />
      <ToolFaq href="/tools/tax-free" />
      <ToolNote>
        <p>
          規則依據国税庁「輸出物品販売場制度のリファンド方式への見直し」及其 Q&amp;A（令和 8 年 11 月 1 日起實施，官方連結在上方對照表下面）：同一位旅客、同一家店、同一天的稅抜合計滿 5,000 日圓；購買日翌日起 90 天內從出境的機場或港口讓海關確認；別送的商品拿不到退稅。
          一般物品／消耗品的區分與消耗品 50 萬日圓上限在新制廢止（国税庁 Q&amp;A 概要編 問 4）。怎麼退、手續費誰出，法令沒有規定，依店家與退稅業者。資料更新日 2026-12-02；制度可能再調整，一切以國稅庁最新公告與店家說明為準。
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

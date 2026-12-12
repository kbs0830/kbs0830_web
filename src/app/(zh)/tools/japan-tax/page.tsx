import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanTax from "@/features/japan-tax/components/JapanTax";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import TaxFreePanel from "@/features/japan-tax/components/TaxFreePanel";
import Tabs from "@/shared/ui/Tabs";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 日本消費稅換算（TODO J6，2026-11-24）。2026-12-02 小工具整併：「日本退稅試算」（/tools/tax-free）併進來當第二個分頁 #refund，舊網址在 next.config.ts 轉過來
export const metadata: Metadata = withShare({
  // 2026-12-09 流量第二輪①：12/02 改成答案式標題（拿掉「計算」）後每日曝光 25～31 → 1～3，看得到的搜尋字都是計算意圖（税抜き計算、消費税 8 計算），「計算・税込税抜」放回前段
  title: "日本消費稅計算機：税込・税抜換算（10%・外帶 8%）＋退稅試算",
  description: "輸入標價，算出日本消費稅的税込、税抜與稅額（一般 10%、外帶食品 8%），順便換成台幣。外國旅客退稅試算照 2026 年 11 月新制：同店同天税抜滿 5,000 日圓、出境時海關確認、購買隔天起 90 天內。",
  alternates: { canonical: "/tools/japan-tax" },
});

export default function JapanTaxPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Tax"
      title={<>日本消費稅・退稅</>}
      intro="輸入標價，算出税込、税抜和稅額，順便換成台幣。日本消費稅一般 10%、外帶食品 8%；標價常寫「税抜」（未稅），結帳才加稅。外國旅客買滿一定金額能退稅，2026 年 11 月起的新制在「退稅試算」分頁。"
    >
      <ToolJsonLd href="/tools/japan-tax" />
      <Tabs
        syncHash
        label="日本消費稅與退稅"
        items={[
          {
            key: "tax",
            label: "消費稅換算",
            labelEn: "Consumption tax",
            panel: (
              /* fallback＝工具載入後的實際高度（2026-12-01 實測：手機 316px、桌機 175px；元件不再有 min-h 保底） */
              <Suspense fallback={<div className="min-h-[453px] sm:min-h-[218px]" />}>
                <WidgetBoundary><JapanTax /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "refund", label: "退稅試算", labelEn: "Tax-free refund", panel: <TaxFreePanel /> },
        ]}
      />
      <ToolFaq href="/tools/japan-tax" />
      <ToolNote related={<RelatedPostsForTool href="/tools/japan-tax" inFold />}>
        <p>
          日本消費稅一般 10%；外帶的食品、飲料（不含酒）是 8%（軽減税率），同一家店內用就是 10%。稅額的小數這裡一律捨去，店家的算法可能差 1 日圓。
          外國旅客免稅能退多少，用上面的{" "}
          <a href="#refund" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">退稅試算</a>
          分頁。
        </p>
        <p>
          台幣用今天台銀、玉山日幣現金賣出比較低的那家換算，詳細比價在{" "}
          <Link href="/tools/jpy" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            日幣換匯比價
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import JapanTax from "@/components/tools/JapanTax";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import TaxFreePanel from "@/components/tools/panels/TaxFreePanel";
import Tabs from "@/components/ui/Tabs";
import WidgetBoundary from "@/components/ui/WidgetBoundary";

// 日本消費稅換算（TODO J6，2026-11-24）。2026-12-02 小工具整併：「日本退稅試算」（/tools/tax-free）併進來當第二個分頁 #refund，舊網址在 next.config.ts 轉過來
export const metadata: Metadata = withShare({
  title: "日本消費稅 10%｜外帶 8%｜退稅門檻 5,000 日圓｜2026 新制退稅試算",
  description: "日本消費稅一般 10%、外帶食品 8%（內用 10%）；外國旅客退稅門檻是同店同天稅抜滿 5,000 日圓。輸入標價，算税込、税抜、稅額與台幣；另有 2026 年 11 月新制退稅試算（先付含稅、出境海關確認、90 天期限）。",
  alternates: { canonical: "/tools/japan-tax" },
});

export default function JapanTaxPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Tax"
      title={<>日本消費稅・退稅</>}
      intro="日本消費稅一般 10%、外帶食品 8%；標價常寫「税抜」（未稅），結帳才加稅，輸入標價就能算出實際要付多少，順便換成台幣。外國旅客買滿一定金額能退稅，2026 年 11 月起改成新制，在「退稅試算」分頁。"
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
      <ToolNote>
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

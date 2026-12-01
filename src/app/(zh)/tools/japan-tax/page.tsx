import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import JapanTax from "@/components/tools/JapanTax";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 日本消費稅換算（TODO J6，2026-11-24）
export const metadata: Metadata = withShare({
  title: `日本消費稅計算機：税込／税抜一鍵換算、換台幣 — ${OWNER_NAME}`,
  description: "日本消費稅計算機：輸入標價，立刻算出税込（含稅）、税抜（未稅）和消費稅額，支援一般 10% 與外帶食品 8%（軽減税率），並用今天匯率換成台幣。",
  alternates: { canonical: "/tools/japan-tax" },
});

export default function JapanTaxPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Tax"
      title={<>日本消費稅換算</>}
      intro="日本標價常常寫「税抜」（未稅），結帳才加 10%。輸入標價，算出實際要付多少，順便換成台幣。"
    >
      <ToolJsonLd href="/tools/japan-tax" />
      {/* fallback＝工具載入後的實際高度（2026-12-01 實測：手機 316px、桌機 175px；元件不再有 min-h 保底） */}
      <Suspense fallback={<div className="min-h-[316px] sm:min-h-[175px]" />}>
        <JapanTax />
      </Suspense>
      <ToolFaq href="/tools/japan-tax" />
      <ToolNote>
        <p>
          日本消費稅一般 10%；外帶的食品、飲料（不含酒）是 8%（軽減税率），同一家店內用就是 10%。稅額的小數這裡一律捨去，店家的算法可能差 1 日圓。
          外國旅客免稅的規則另外看店家跟現行制度，這裡不算。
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

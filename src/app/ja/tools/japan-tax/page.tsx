import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanTax from "@/features/japan-tax/components/JapanTax";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import TaxFreePanel from "@/features/japan-tax/components/TaxFreePanel";
import Tabs from "@/shared/ui/Tabs";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { OWNER_NAME } from "@/shared/site/site";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 日本語版（2026-12-02 日文版第一階段）
export const metadata: Metadata = withShare({
  title: `消費税 10%｜持ち帰り 8%｜免税（リファンド方式）計算 2026年新制度 — ${OWNER_NAME}`,
  description: "消費税は標準10%、持ち帰りの飲食料品は軽減税率8%。免税は同じ店・同じ日の税抜合計5,000円から。価格を入力すると税込・税抜・消費税額と台湾ドルの目安がわかります。2026年11月からの免税（リファンド方式）の計算も同じページでできます。",
  alternates: { canonical: "/ja/tools/japan-tax" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapaneseJapanTaxPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 消費税"
      title={<>消費税・免税計算</>}
      intro="日本の店頭では、税抜の値札（外税表示）をよく見かけます。表示されている価格を入力すると、実際に支払う税込の金額がわかります。台湾ドルでいくらかの目安も出ます。免税（リファンド方式）の計算は「免税」のタブです。"
    >
      <ToolJsonLd href="/tools/japan-tax" locale="ja" />
      <Tabs
        syncHash
        label="消費税と免税の計算"
        items={[
          {
            key: "tax",
            label: "消費税",
            labelEn: "Consumption tax",
            panel: (
              <Suspense fallback={<div className="min-h-[316px] sm:min-h-[175px]" />}>
                <WidgetBoundary><JapanTax locale="ja" /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "refund", label: "免税（リファンド方式）", labelEn: "Tax-free refund", panel: <TaxFreePanel locale="ja" /> },
        ]}
      />
      <ToolFaq href="/tools/japan-tax" locale="ja" />
      <ToolNote locale="ja">
        <p>
          消費税（国税の消費税と地方消費税の合計）の標準税率は10%です。酒類・外食（イートインを含む）を除く飲食料品と、定期購読の新聞には軽減税率8%が適用されます。同じ食べ物でも、店内で食べると10%、持ち帰りなら8%です。
          1円未満の端数はここでは切り捨てで計算しています。実際のお店では切り上げや四捨五入のこともあり、1円違うことがあります。
          訪日外国人向けの免税（輸出物品販売場制度）は別の仕組みなので、上の
          <a href="#refund" className={link}>
            免税（リファンド方式）
          </a>
          のタブで計算します。
        </p>
        <p>
          台湾ドルの金額は、このサイトが取得している台湾の銀行のうち、日本円の現金売りレートがもっとも低いものを使った目安です。銀行ごとの比較は
          <Link href="/ja/tools/jpy" className={link}>
            日本円レート比較
          </Link>
          をご覧ください。
        </p>
      </ToolNote>
    </PageShell>
  );
}

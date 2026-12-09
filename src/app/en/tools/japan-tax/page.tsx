import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JapanTax from "@/features/japan-tax/components/JapanTax";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import TaxFreePanel from "@/features/japan-tax/components/TaxFreePanel";
import Tabs from "@/shared/ui/Tabs";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 英文版（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：工具元件跟中文版共用，傳 locale="en"；hreflang 由 withShare 依 canonical 自動產生
export const metadata: Metadata = withShare({
  // 2026-12-09 流量第二輪①：英文搜尋字全是「japan (tourist / vat) tax refund calculator」「how much is the tax refund in japan」，退稅計算放標題前段
  title: "Japan Tax Refund Calculator for Tourists & Consumption Tax (2026)",
  description: "Estimate your Japan tourist tax (VAT) refund under the November 2026 rules: ¥5,000 pre-tax minimum per store per day, refunded after a customs check at departure. Also calculates 10% or 8% consumption tax in yen and NT$.",
  alternates: { canonical: "/en/tools/japan-tax" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishJapanTaxPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · Japan Tax"
      title={<>Japan Consumption Tax & Tax-Free Refund</>}
      intro="Work out your tourist tax refund under the November 2026 rules in the tax-free tab, or enter a shelf price to see what you will actually pay, in yen and New Taiwan dollars. Prices in Japan are often shown before tax (zeinuki), with 10% added at the register."
    >
      <ToolJsonLd href="/tools/japan-tax" locale="en" />
      <Tabs
        syncHash
        label="Japan consumption tax and tax-free refund"
        items={[
          {
            key: "tax",
            label: "Consumption tax",
            labelEn: "Consumption tax",
            panel: (
              <Suspense fallback={<div className="min-h-[316px] sm:min-h-[175px]" />}>
                <WidgetBoundary><JapanTax locale="en" /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "refund", label: "Tax-free refund", labelEn: "Tax-free refund", panel: <TaxFreePanel locale="en" /> },
        ]}
      />
      <ToolFaq href="/tools/japan-tax" locale="en" />
      <ToolNote locale="en">
        <p>
          Japan&rsquo;s consumption tax is 10% in general. Takeout food and non-alcoholic drinks are taxed at a reduced 8%, while the same item eaten in the shop is 10%. Fractions of a yen are always rounded down here; a store may round differently and differ by ¥1.
          Tax-free shopping for visitors is a separate system and is calculated in the tax-free refund tab above.
        </p>
        <p>
          The NT$ figures use the lowest cash selling rate for yen among the Taiwanese banks tracked here. For the full comparison, see the{" "}
          <Link href={toolPath("en", "/tools/jpy")} className={link}>
            yen exchange comparison
          </Link>
          .
        </p>
      </ToolNote>
    </PageShell>
  );
}

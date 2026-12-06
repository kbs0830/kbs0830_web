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
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import WidgetBoundary from "@/components/ui/WidgetBoundary";

// 英文版（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：工具元件跟中文版共用，傳 locale="en"；hreflang 由 withShare 依 canonical 自動產生
export const metadata: Metadata = withShare({
  title: "Japan Consumption Tax 10% | Takeout Food 8% | Tax-Free Refund Calculator (2026 Rules)",
  description: "Japan's consumption tax is 10%, or 8% on takeout food. Tourists can get a tax refund from ¥5,000 before tax per store per day. Enter a price for tax-included and tax-excluded amounts in yen and NT$, or use the tax-free refund calculator for the November 2026 refund system.",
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
      intro="Prices in Japan are often shown before tax (zeinuki), with 10% added at the register. Enter the shelf price to see what you will actually pay, and what that is in New Taiwan dollars. Visitors can get the tax back on larger purchases; the November 2026 rules are in the tax-free tab."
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

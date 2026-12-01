import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import JapanTax from "@/components/tools/JapanTax";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：工具元件跟中文版共用，傳 locale="en"；hreflang 由 withShare 依 canonical 自動產生
export const metadata: Metadata = withShare({
  title: `Japan Consumption Tax Calculator: Tax-Included ⇄ Tax-Excluded Prices, in NT$ — ${OWNER_NAME}`,
  description: "Japan consumption tax calculator: enter a shelf price to get the tax-included, tax-excluded and tax amounts at the standard 10% or the 8% takeout-food rate, converted to NT$ at today's rate.",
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
      title={<>Japan Consumption Tax</>}
      intro="Prices in Japan are often shown before tax (zeinuki), with 10% added at the register. Enter the shelf price to see what you will actually pay, and what that is in New Taiwan dollars."
    >
      <ToolJsonLd href="/tools/japan-tax" locale="en" />
      <Suspense fallback={<div className="min-h-[316px] sm:min-h-[175px]" />}>
        <JapanTax locale="en" />
      </Suspense>
      <ToolNote locale="en">
        <p>
          Japan&rsquo;s consumption tax is 10% in general. Takeout food and non-alcoholic drinks are taxed at a reduced 8%, while the same item eaten in the shop is 10%. Fractions of a yen are always rounded down here; a store may round differently and differ by ¥1.
          Tax-free shopping for visitors is a separate system and is not calculated on this page (see the tax-free refund calculator).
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

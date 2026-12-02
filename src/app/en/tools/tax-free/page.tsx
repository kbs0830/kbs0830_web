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
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"。規則依據在 lib/tools/japan-tax.ts
export const metadata: Metadata = withShare({
  title: `Japan Tax Refund 2026 New Rules Calculator: ¥5,000 Threshold, Pay Tax First, 90-Day Deadline — ${OWNER_NAME}`,
  description: "From November 2026 Japan's tax-free shopping becomes a refund system: pay tax-included, get the tax back after customs confirms at departure. Enter what you bought to see if you pass the ¥5,000 pre-tax threshold, the estimated refund and the customs deadline.",
  alternates: { canonical: "/en/tools/tax-free" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishTaxFreePage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · Tax Free"
      title={<>Japan Tax-Free Refund Calculator</>}
      intro="From November 2026, tax-free shopping in Japan means paying the tax-included price and getting the tax back when you leave. Enter each purchase from one store on one day to see if you pass the threshold, how much you can get back and by when you have to do it."
    >
      <ToolJsonLd href="/tools/tax-free" locale="en" />
      <Suspense fallback={<div className="min-h-[832px] sm:min-h-[584px]" />}>
        <TaxFreeCalc locale="en" />
      </Suspense>
      <TaxFreeRules locale="en" />
      <ToolFaq href="/tools/tax-free" locale="en" />
      <ToolNote locale="en">
        <p>
          The rules follow Japan&rsquo;s National Tax Agency document on revising the tax-free (export goods) system to the refund method, and its Q&amp;A, effective 1 November 2026: purchases by one traveler at one store on one day must total at least ¥5,000 before tax; the goods must be confirmed by customs at the airport or port you depart from within 90 days of the day after purchase; goods that are shipped separately do not qualify.
          The old split between general goods and consumables and the ¥500,000 consumables cap are abolished under the new system (Q&amp;A overview, Q4). How refunds are paid, and who bears any fee, is not set by law and depends on the store and refund operator. Data updated 2 December 2026. Rules may change again. Always follow the National Tax Agency&rsquo;s latest notices and the store&rsquo;s own explanation.
        </p>
        <p>
          This page calculates the consumption tax only; a store or refund operator may charge a handling fee, so the amount you actually get back can be lower. When working back from a tax-included amount, rounding can differ from the store by ¥1, so if you are right at the threshold, trust the receipt. The NT$ figure uses today&rsquo;s best cash selling rate (full comparison in the{" "}
          <Link href={toolPath("en", "/tools/jpy")} className={link}>
            yen exchange comparison
          </Link>
          ).
        </p>
        <p>
          For ordinary before-tax and after-tax conversion, see{" "}
          <Link href={toolPath("en", "/tools/japan-tax")} className={link}>
            Japan Consumption Tax
          </Link>
          .
        </p>
      </ToolNote>
    </PageShell>
  );
}

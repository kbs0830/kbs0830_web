import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import CustomsCheck from "@/features/taiwan-customs/components/CustomsCheck";
import CustomsQuickList from "@/features/taiwan-customs/components/CustomsQuickList";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { CHECKED, SRC } from "@/features/taiwan-customs/lib/rules";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 英文版（2026-12-08）：入境台灣的外國旅客。規則、數字、官方出處跟中文版同一份 features/taiwan-customs/lib/rules.ts（每個出處有 en／enUrl 欄位）。
// 官方有英文頁的（關務署台北關稅局、全國法規資料庫）連英文頁；沒有的（現金、植物罰則）連中文頁並標 (Chinese)
export const metadata: Metadata = withShare({
  title: "Taiwan Customs Duty-Free Allowance 2026: Alcohol, Cigarettes, Prohibited Items",
  description: "Taiwan duty-free allowance for arriving travelers: 1.5 liters of alcohol (18+), 200 cigarettes (20+) and NT$35,000 of other goods. Check your alcohol, cigarettes, medicine, tea and cash for the red or green channel. Meat products, fresh fruit and e-cigarettes are banned.",
  alternates: { canonical: "/en/tools/taiwan-customs" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

/** 官方出處連結：有英文頁連英文頁，沒有就連中文頁並標 (Chinese) */
function SourceLink({ id, children }: { id: keyof typeof SRC; children: string }) {
  const s = SRC[id];
  return (
    <a href={s.enUrl ?? s.url} target="_blank" rel="noopener noreferrer" className={link}>
      {children}
      {s.enUrl ? "" : " (Chinese)"}
    </a>
  );
}

export default function EnglishTaiwanCustomsPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · Taiwan Customs"
      title={<>Taiwan Customs Duty-Free Allowance Checker</>}
      intro="What can you bring into Taiwan duty-free? Each traveler gets 1.5 liters of alcohol (aged 18 or over), 200 cigarettes (one carton; aged 20 or over) and NT$35,000 of other goods. Meat products, fresh fruit and e-cigarettes are banned. Add what you are carrying to see whether to use the green or red channel."
    >
      <ToolJsonLd href="/tools/taiwan-customs" locale="en" />
      <p className="text-xs text-(--muted) font-light">Checked against the official pages on {CHECKED}</p>
      <Suspense fallback={<div className="min-h-[1600px] sm:min-h-[1400px]" />}>
        <CustomsCheck locale="en" />
      </Suspense>
      <div className="mt-12">
        <CustomsQuickList locale="en" />
      </div>
      <ToolFaq href="/tools/taiwan-customs" locale="en" />
      <ToolNote locale="en">
        <p>
          This page only summarizes rules from Taiwan&rsquo;s official pages: the Customs Administration&rsquo;s{" "}
          <SourceLink id="dutyFree">duty-free exemptions</SourceLink>, its{" "}
          <SourceLink id="drugs">rules on medicines, cosmetics and food</SourceLink> and its{" "}
          <SourceLink id="cash">limits on cash</SourceLink> (Ministry of Finance), the Animal and Plant Health Inspection Agency&rsquo;s{" "}
          <a href="https://www.aphia.gov.tw/en/ws.php?id=15801" target="_blank" rel="noopener noreferrer" className={link}>
            passenger quarantine page
          </a>{" "}
          (Ministry of Agriculture), and the{" "}
          <SourceLink id="animalLaw">Act on the Prevention and Control of Infectious Animal Diseases</SourceLink>. Where an official page has no English version, the link says (Chinese). Taipei Customs&rsquo; English pages say the Chinese version prevails if the two differ.
        </p>
        <p>
          Where the official pages are unclear (how to count two kinds of tobacco together, the allowance for other goods for underage travelers, dairy and eggs, instant noodle seasoning packets), this page does not guess: use the red channel and ask Customs. Rules change, so check the official pages again before you travel.
        </p>
        <p>
          Shopping in Japan before you fly? Work out the tax and refund with the{" "}
          <Link href={toolPath("en", "/tools/japan-tax")} className={link}>
            Japan consumption tax and tax-free refund calculator
          </Link>
          .
        </p>
      </ToolNote>
    </PageShell>
  );
}

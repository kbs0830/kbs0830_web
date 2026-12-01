import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import JpyExchange from "@/components/tools/JpyExchange";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"
export const metadata: Metadata = withShare({
  title: `Yen Exchange Rates Compared: Today's Rates at 5 Taiwanese Banks — ${OWNER_NAME}`,
  description: "Where is the best place to buy yen in Taiwan? Enter an NT$ amount and compare today's yen rates at Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan (cash and account), see how many yen each gives you, and check the 90-day trend.",
  alternates: { canonical: "/en/tools/jpy" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishJpyPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · JPY"
      title={<>Yen Exchange Comparison</>}
      intro="Enter the New Taiwan dollars you want to exchange and compare today's yen rates at Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan. The best one is listed first. The amount is kept in the URL, so you can share it."
    >
      <ToolJsonLd href="/tools/jpy" locale="en" />
      <Suspense fallback={<div className="min-h-[701px] sm:min-h-[742px]" />}>
        <JpyExchange locale="en" />
      </Suspense>
      <ToolNote locale="en">
        <p>
          The rates are each bank&rsquo;s posted &ldquo;selling&rdquo; rate (the price at which you buy yen from the bank) and refresh every 10 minutes. The trend line is Yahoo Finance&rsquo;s market mid-rate, used to judge whether yen is cheap or expensive right now; it is not a bank rate.
          What you actually get is the price at the bank counter or in online banking at that moment. Mega, SinoPac and Hua Nan data comes from the endpoints their own rate pages use (no public terms of use), fetched every 10 minutes; a bank that cannot be reached is simply left out.
        </p>
        <p>
          This tool is the live version of my course project,{" "}
          <Link href="/en/projects/yen-rate-analyzer" className={link}>
            Yen Rate Analyzer
          </Link>
          . The original scraped six banks; the web version shows the five that can be fetched reliably: Bank of Taiwan (official CSV), E.SUN, Mega, SinoPac and Hua Nan (spot rate only, no cash rate). Cathay, CTBC, Taishin and Fubon compute their rates with JavaScript or block scrapers, and I could not find a stable source, so they are not included.
        </p>
      </ToolNote>
    </PageShell>
  );
}

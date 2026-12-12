import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JpyExchangeFirst from "@/features/jpy/components/JpyExchangeFirst";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import YenCardPanel from "@/features/jpy/components/YenCardPanel";
import Tabs from "@/shared/ui/Tabs";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"
export const metadata: Metadata = withShare({
  title: "Yen to NT$: How Much Is ¥1,000 in Taiwan Dollars? Compare 5 Banks Today + Yen Cheat Card",
  description: "How much is ¥1,000 in Taiwan dollars? A quick table for ¥100 to ¥100,000 (switchable to NT$ into yen), plus which bank gives the best yen rate? Enter an NT$ amount and compare today's cash rates at Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan, or make a phone-wallpaper cheat card from today's best rate.",
  alternates: { canonical: "/en/tools/jpy" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishJpyPage() {
  return (
    <PageShell
      locale="en"
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · JPY"
      title={<>Yen Exchange Comparison</>}
      intro={<span className="block max-w-3xl">See what common amounts (¥1,000, ¥10,000 and so on) cost in NT$, then enter the New Taiwan dollars you want to exchange and compare today&rsquo;s yen rates at Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan. The best one is listed first. The amount is kept in the URL, so you can share it. For shopping in Japan, the Yen card tab makes a phone wallpaper from today&rsquo;s rate.</span>}
    >
      <ToolJsonLd href="/tools/jpy" locale="en" />
      <Tabs
        syncHash
        label="Yen exchange"
        items={[
          {
            key: "compare",
            label: "Rate comparison",
            labelEn: "Rate comparison",
            panel: (
              <Suspense fallback={<div className="min-h-[1717px] sm:min-h-[1561px] lg:min-h-[1116px]" />}>
                <WidgetBoundary><JpyExchangeFirst locale="en" /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "card", label: "Yen card", labelEn: "Yen card", panel: <div className="max-w-3xl"><YenCardPanel locale="en" /></div> },
        ]}
      />
      <div className="max-w-3xl">
        <ToolFaq href="/tools/jpy" locale="en" />
      </div>
      <div className="max-w-3xl"><ToolNote locale="en">
        <p>
          The rates are each bank&rsquo;s posted &ldquo;selling&rdquo; rate (the price at which you buy yen from the bank) and refresh every 10 minutes. The trend line is Yahoo Finance&rsquo;s market mid-rate, used to judge whether yen is cheap or expensive right now; it is not a bank rate.
          What you actually get is the price at the bank counter or in online banking at that moment. Mega, SinoPac and Hua Nan data comes from the endpoints their own rate pages use (no public terms of use), fetched every 10 minutes; a bank that cannot be reached is listed last and marked temporarily unavailable (its last successful rate is kept, with the time, if there is one).
        </p>
        <p>
          This tool is the live version of my course project,{" "}
          <Link href="/en/projects/yen-rate-analyzer" className={link}>
            Yen Rate Analyzer
          </Link>
          . The original scraped six banks; the web version shows up to five (whichever respond at the moment; a bank that cannot be reached is listed last and marked as temporarily unavailable): Bank of Taiwan (official CSV), E.SUN, Mega, SinoPac and Hua Nan. Cathay, CTBC, Taishin and Fubon compute their rates with JavaScript or block scrapers, and I could not find a stable source, so they are not included.
        </p>
      </ToolNote></div>
    </PageShell>
  );
}

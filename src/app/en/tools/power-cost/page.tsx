import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PowerCost from "@/features/power-cost/components/PowerCost";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"
export const metadata: Metadata = withShare({
  title: `Home Server Electricity Cost: A Computer Running 24/7 for a Year vs. a VPS — ${OWNER_NAME}`,
  description: "Enter your computer's average power draw (watts) and your price per kWh to get the monthly and yearly electricity use and cost of running it around the clock, then compare it with a VPS rental and see how many months until self-hosting pays off.",
  alternates: { canonical: "/en/tools/power-cost" },
});

export default function EnglishPowerCostPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Power" title={<>What does a home server cost in electricity?</>} intro="Enter the average power draw and your electricity price to see what running a computer 24 hours a day costs per month and per year, and whether that beats renting a VPS.">
      <ToolJsonLd href="/tools/power-cost" locale="en" />
      <PowerCost locale="en" />
      <ToolNote href="/tools/power-cost" locale="en">
        <p>
          Taipower (Taiwan&rsquo;s utility) uses tiered pricing that differs between summer and non-summer months, so you enter the price yourself: the total on your latest bill divided by the kilowatt-hours used is the most accurate figure. Measure power draw with a plug-in power meter; idle and full load are very different. Prices here are in New Taiwan dollars (NT$).
        </p>
        <p>This website runs on a desktop at home (through a Cloudflare Tunnel). The costs beyond electricity: you handle power cuts, internet outages and hardware failures yourself.</p>
      </ToolNote>
    </PageShell>
  );
}

import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanHomeCostView from "@/features/japan-home-cost/components/JapanHomeCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本買房・持有成本試算：英文版（2026-12-10）
export const metadata: Metadata = withShare({
  title: `Japan Home Buying Cost Calculator: Acquisition, Registration and Property Tax — ${OWNER_NAME}`,
  description: "How much does it cost to buy and hold an apartment in Japan? Enter the price, floor area and year built for the agent fee cap, acquisition tax, registration tax, stamp tax, yearly fixed asset tax, management fee, repair reserve and a 10-year total, with official sources and a checked date.",
  alternates: { canonical: "/en/tools/japan-home-cost" },
});

export default function Page() {
  return <JapanHomeCostView locale="en" />;
}

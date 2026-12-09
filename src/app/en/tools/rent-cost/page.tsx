import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import RentCostView from "@/features/rent-cost/components/RentCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本租屋初期費用試算：英文版
export const metadata: Metadata = withShare({
  title: `Japan Rental Move-in Cost Calculator: Deposit, Key Money, Agent Fee Cap — ${OWNER_NAME}`,
  description: "How much do you pay up front to rent an apartment in Japan? Enter rent, deposit (shikikin), key money (reikin), agent fee, guarantor and insurance for the total, with the agent fee checked against its legal cap.",
  alternates: { canonical: "/en/tools/rent-cost" },
});

export default function Page() {
  return <RentCostView locale="en" />;
}

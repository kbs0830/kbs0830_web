import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import RentCostView from "@/features/rent-cost/components/RentCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本租屋初期費用試算（2026-12-02，來源：tools-travel3 沒做完的邏輯收尾）
export const metadata: Metadata = withShare({
  title: `日本租屋初期費用試算｜仲介費上限、敷金禮金 — ${OWNER_NAME}`,
  description: "日本租屋初期費用怎麼算？輸入月租、敷金、礼金、仲介手数料、保証會社、火災保険、鍵交換，算出入住前要準備多少日圓；仲介手数料照國土交通省告示的法定上限（0.5 個月＋稅）檢查。",
  alternates: { canonical: "/tools/rent-cost" },
});

export default function Page() {
  return <RentCostView />;
}

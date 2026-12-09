import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import RentCostView from "@/features/rent-cost/components/RentCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本租屋初期費用試算：日本語版
export const metadata: Metadata = withShare({
  title: `賃貸の初期費用シミュレーション｜敷金・礼金・仲介手数料の上限 — ${OWNER_NAME}`,
  description: "賃貸の初期費用はいくら？家賃・敷金・礼金・仲介手数料・保証会社費用・火災保険料・鍵交換費用を入力して、入居前に必要な合計金額を計算。仲介手数料は法定の上限（0.5か月分＋消費税）もチェックします。",
  alternates: { canonical: "/ja/tools/rent-cost" },
});

export default function Page() {
  return <RentCostView locale="ja" />;
}

import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import JapanLivingCostView from "@/features/japan-living-cost/components/JapanLivingCostView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本留學・打工度假每月預算（2026-12-12，工具盤點新點子）
export const metadata: Metadata = withShare({
  title: `日本留學、打工度假每月預算試算｜國保、年金、住民稅 — ${OWNER_NAME}`,
  description: "在日本留學或打工度假，每個月要準備多少？填房租、伙食、交通，算出每月預算與國民健康保險、國民年金（學生納付特例）、住民稅，留學生每週 28 小時工時圖；福岡市、東京 23 區，率附官方出處與查證日。",
  alternates: { canonical: "/tools/japan-living-cost" },
});

export default function Page() {
  return <JapanLivingCostView />;
}

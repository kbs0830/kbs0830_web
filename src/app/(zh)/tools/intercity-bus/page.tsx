import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { IntercityBusView } from "@/features/intercity-bus/components/IntercityBusView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：西部幹線國道客運（選兩個城市看班次、時間、業者）。資料在 public/intercity-bus/west.json（scripts/build-intercity-bus.mjs 產生）
export const metadata: Metadata = withShare({
  title: `國道客運路線班次票價：台北、新北、桃園、機場、台中、台南、高雄 · Intercity Bus — ${OWNER_NAME}`,
  description: "六都與桃園機場之間的國道客運：選兩個城市，列出直達路線的業者、路線號、起訖站、途經站、一天幾班、首末班、尖離峰班距、行車時間與票價，可排序。政府公路客運開放資料，附資料日期。",
  alternates: { canonical: "/tools/intercity-bus" },
});

export default function Page() {
  return <IntercityBusView />;
}

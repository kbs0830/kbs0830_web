import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import { IntercityBusHubView } from "@/components/tools/pages/IntercityBusView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：西部幹線國道客運（選兩個城市看班次、時間、業者）。資料在 public/intercity-bus/west.json（scripts/build-intercity-bus.mjs 產生）
export const metadata: Metadata = withShare({
  title: `國道客運班次查詢：台北、台中、高雄一天幾班、要多久（西部幹線） · Intercity Bus — ${OWNER_NAME}`,
  description: "台北到台中、台北到高雄、台中到高雄的國道客運：選兩個城市，看表定行車時間、一天幾班、首末班、尖離峰班距與統聯、國光、和欣等業者比較。政府公路客運開放資料，附資料日期。",
  alternates: { canonical: "/tools/intercity-bus" },
});

export default function Page() {
  return <IntercityBusHubView />;
}

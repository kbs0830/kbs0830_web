import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import TyphoonFlightsView from "@/features/typhoon-flights/components/TyphoonFlightsView";

// 颱風來了，小港會不會停飛（2026-12-12，待辦 N8，使用者選「現在開工」）。
// 頁面本體在 features/typhoon-flights/components/TyphoonFlightsView.tsx；資料 features/typhoon-flights/lib/（氣象廳、氣象署、小港看板，伺服器最快 3 分鐘抓一次）。
export const metadata: Metadata = withShare({
  title: `颱風來了小港機場會停飛嗎：取消、延誤班數與福岡航線即時 — ${OWNER_NAME}`,
  description: "颱風消息、氣象署警報和高雄小港機場看板放在同一頁：現在有沒有颱風、小港已取消幾班、日本與福岡航線有沒有延誤。只講現況不預測，附官方連結，每 3 分鐘更新。",
  alternates: { canonical: "/tools/typhoon-flights" },
});

export default function Page() {
  return <TyphoonFlightsView />;
}

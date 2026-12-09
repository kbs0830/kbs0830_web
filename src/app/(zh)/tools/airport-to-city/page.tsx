import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { AirportCityHubView } from "@/features/airport-to-city/components/AirportToCityView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：日本機場到市區（流量研究 #13）。資料在 features/airport-to-city/lib/airport-city.ts
export const metadata: Metadata = withShare({
  title: `日本機場到市區要多久？福岡、成田、羽田、關西、中部、新千歲、那霸交通方式 · Airport to City — ${OWNER_NAME}`,
  description: "福岡機場到博多 5 分、成田到東京、羽田到品川、關西機場到難波、中部到名古屋、新千歲到札幌、那霸到國際通：地鐵、電車、單軌、巴士的大概時間與票價，附官方來源與更新日。",
  alternates: { canonical: "/tools/airport-to-city" },
});

export default function Page() {
  return <AirportCityHubView />;
}

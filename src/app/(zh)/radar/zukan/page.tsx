import type { Metadata } from "next";
import ZukanView from "@/features/radar/components/ZukanView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 機體図鑑（2026-11-25，使用者：「更有創意一點」「有感一點的改動」）：自家雷達收到過的機型點亮，沒收到的是灰色剪影。
// 資料：scripts/lib/radar.js 的 state.dex（每種機型的初見日期、累計架次，永久保留）。只有機型、日期、架次——沒有位置、時間、識別碼。
export const metadata: Metadata = withShare({
  title: `機體図鑑：自家 ADS-B 雷達收到過的飛機機型 · Aircraft Dex — ${OWNER_NAME}`,
  description: "家裡自己架的 ADS-B 接收器收到過哪些飛機？A321neo、777-300ER、747-8……收到過的點亮、記下初見日期，還沒收到的是剪影。",
  alternates: { canonical: "/radar/zukan" },
});

export default function ZukanPage() {
  return <ZukanView />;
}

import type { Metadata } from "next";
import { MrtPlatformsView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `捷運月台介紹：島式還是側式？台北轉乘站、高雄全站 — ${OWNER_NAME}`,
  description: "臺北捷運每個轉乘站、高雄捷運與環狀輕軌每一站是島式月台還是側式月台，附官網與條目出處；查不到可靠資料的站直接寫「請看站內指標」，不猜。",
  alternates: { canonical: "/tools/mrt-platforms" },
});

export default function Page() {
  return <MrtPlatformsView />;
}

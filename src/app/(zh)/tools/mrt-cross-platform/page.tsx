import type { Metadata } from "next";
import { MrtCrossPlatformView } from "@/components/mrt/MrtViews";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：捷運小工具（站號、月台、平行轉乘）。資料與出處在 lib/mrt/，頁面本體在 components/mrt/MrtViews.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `台北捷運平行轉乘：古亭、東門、西門同月台怎麼換？ — ${OWNER_NAME}`,
  description: "古亭、中正紀念堂、東門、西門 4 站可以同月台換線：選你搭的路線和方向，看轉哪個方向走到對面就好、哪個要上下樓；東門的方向跟另外三站不一樣，其他轉乘站與高雄美麗島都要換月台。",
  alternates: { canonical: "/tools/mrt-cross-platform" },
});

export default function Page() {
  return <MrtCrossPlatformView />;
}

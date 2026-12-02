import type { Metadata } from "next";
import ThsrOvertakingView from "@/components/thsr/ThsrOvertakingView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：高鐵待避。台灣高鐵官網時刻表 PDF（表定時刻）推算慢車在哪站停等、被哪幾班超過；頁面本體在 components/thsr/。
export const metadata: Metadata = withShare({
  title: `高鐵待避：慢車在哪一站等快車、被幾班超過？ · THSR Overtaking — ${OWNER_NAME}`,
  description: "選高鐵車次，看它在哪一站停等、比最快班次多花幾分鐘、被哪幾班車超過；另有全線最常待避的站、一班各站停的車平均被超幾次。依表定時刻推算，標時刻表資料日期。",
  alternates: { canonical: "/tools/thsr-overtaking" },
});

export default function Page() {
  return <ThsrOvertakingView />;
}

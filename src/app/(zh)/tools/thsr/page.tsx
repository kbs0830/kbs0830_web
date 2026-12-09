import type { Metadata } from "next";
import ThsrView from "@/features/thsr/components/ThsrView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：高鐵三個小工具合成一頁（待避、交會查詢、車次編號）。台灣高鐵官網時刻表 PDF 的表定時刻推算；頁面本體在 features/thsr/components/。
export const metadata: Metadata = withShare({
  title: `高鐵待避、交會查詢、車次編號：慢車在哪站等快車、這班會跟誰交會？ · THSR — ${OWNER_NAME}`,
  description: "輸入高鐵車次，看慢車在哪一站待避、被幾班超過、沿途幾點幾分會跟哪些對向列車交會，以及單數南下、四位數是什麼班次等車次編號規律。依表定時刻推算，標時刻表資料日期，誤點時會不準。",
  alternates: { canonical: "/tools/thsr" },
});

export default function Page() {
  return <ThsrView />;
}

import type { Metadata } from "next";
import WaterView from "@/features/water-hardness/components/WaterView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02：台灣自來水硬度地圖。台水「用戶水質資訊公開」鄉鎮層級總硬度 × 選舉地圖的底圖與元件；頁面本體在 features/water-hardness/components/WaterView.tsx（中英共用）。
export const metadata: Metadata = withShare({
  title: `台灣自來水硬度地圖：我家的水是軟水還是硬水？（鄉鎮市區） · Water Hardness Map — ${OWNER_NAME}`,
  description: "先看縣市平均與範圍，再點進去看鄉鎮市區：台灣自來水公司公布的自來水總硬度、是軟水還是硬水、離法定上限（300 mg/L）多遠。341 個鄉鎮市區，分類附 USGS 出處，沒有資料的地方不猜，硬度不是安全等級。",
  alternates: { canonical: "/tools/water-hardness" },
});

export default function Page() {
  return <WaterView />;
}

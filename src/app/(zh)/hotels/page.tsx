import type { Metadata } from "next";
import HotelsView from "@/features/travel/components/HotelsView";
import { withShare } from "@/shared/site/share-meta";
import { hotelsByPlace } from "@/features/travel/lib/hotels";

// 搜尋結果的標題跟說明（TODO R3，2026-11-28）：Search Console 看到 /hotels 有曝光、0 點擊，查的人是在找某間飯店或某個城市，
// 原本那句「只記名稱跟城市，不記日期」是寫給自己的隱私說明，放在搜尋結果浪費了。改成列具體的城市名；隱私說明留在頁面內。
// 城市名從資料產生（新增城市會跟著變），每間飯店有錨點 #hotel-名稱。
const hotelCities = hotelsByPlace().flatMap(([, cities]) => cities.map(([city, hotels]) => [city, hotels.length] as const)).toSorted((a, b) => b[1] - a[1]);
const hotelTotal = hotelCities.reduce((n, [, c]) => n + c, 0);
const cityNames = hotelCities.slice(0, 6).map(([city]) => city).join("、");

export const metadata: Metadata = withShare({
  title: `住過的飯店清單：${hotelCities.slice(0, 3).map(([city]) => city).join("、")}… · Hotel Log — PINGWEI LI`,
  description: `住過的 ${hotelTotal} 間飯店，依城市整理（${cityNames}…），附飯店集團統計與地圖。`,
  alternates: { canonical: "/hotels", types: { "text/markdown": "/hotels.md" } },
}, { ownImage: true });

export default function HotelsPage() {
  return <HotelsView />;
}

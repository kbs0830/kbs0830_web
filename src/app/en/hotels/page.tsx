import type { Metadata } from "next";
import HotelsView from "@/features/travel/components/HotelsView";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { CITY_NAME_EN } from "@/features/travel/lib/travel-en";
import { CITIES, hotelsByPlace } from "@/features/travel/lib/hotels";

// 英文版 /en/hotels（2026-12-02）：畫面跟中文版共用 HotelsView；只有飯店名稱＋城市，不記日期。城市名從資料產生，跟中文版一樣。
const cityKey = new Map(Object.entries(CITIES).map(([k, c]) => [c.name, k]));
const hotelCities = hotelsByPlace().flatMap(([, cities]) => cities.map(([city, hotels]) => [CITY_NAME_EN[cityKey.get(city)!], hotels.length] as const)).toSorted((a, b) => b[1] - a[1]);
const hotelTotal = hotelCities.reduce((n, [, c]) => n + c, 0);

export const metadata: Metadata = withShare({
  title: `Hotels stayed in: ${hotelCities.slice(0, 3).map(([city]) => city).join(", ")}… · Hotel Log — ${OWNER_NAME}`,
  description: `${hotelTotal} hotels stayed in, listed by city (${hotelCities.slice(0, 6).map(([city]) => city).join(", ")}…), with hotel group statistics and a map.`,
  alternates: { canonical: "/en/hotels" },
}, { ownImage: true });

export default function EnglishHotelsPage() {
  return <HotelsView locale="en" />;
}

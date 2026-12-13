import { KLOOK, klookUrl } from "@/shared/site/klook";
import { jpCity } from "@/shared/registry/weather-cities";
import type { Trip } from "@/features/my-trip/lib/plan";

// 我的旅程的 Klook 聯盟連結（2026-12-13）：行程結果最後一塊「下一步」。
// eSIM：設定檔有填就出現；景點門票・體驗：只放「行程城市」裡設定檔有填連結的第一個城市（一個就好，不要變成一排購物連結）。
// 兩個都沒有＝回 null＝整塊不渲染。範例行程（使用者還沒填自己的）呼叫端不要放。
export interface TripKlook {
  esim: string | null;
  attraction: { url: string; city: string } | null;
}

export function tripKlook(trip: Pick<Trip, "cities">, links: { esim: string; attractions: Readonly<Record<string, string>> } = KLOOK): TripKlook | null {
  const esim = klookUrl(links.esim);
  let attraction: TripKlook["attraction"] = null;
  for (const id of trip.cities) {
    const url = klookUrl(links.attractions[id]);
    if (url) {
      attraction = { url, city: jpCity(id).zh };
      break;
    }
  }
  return esim || attraction ? { esim, attraction } : null;
}

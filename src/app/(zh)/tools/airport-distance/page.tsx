import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AirportDistanceView from "@/components/tools/pages/AirportDistanceView";
import { OWNER_NAME } from "@/lib/site/site";

// 機場距離／航程（TODO J5，2026-11-24）。我飛過的機場用中文名（lib/travel/flights.ts），其他用 OurAirports 的英文城市名
// 2026-11-30 併進「航班時差換算」（使用者選了「航班時間合成一個」）：兩個都在算飛多久、幾點到。計算機放在 #arrival，
// 網址參數加 t 前綴（tfrom、tdep…），不跟上面機場代碼的 from／to 打架；/tools/flight-time 由 app/tools/flight-time/route.ts 轉過來（舊參數改成 t*）
export const metadata: Metadata = withShare({
  title: `飛機幾點到？台灣飛日本抵達時間換算、機場距離（含時差） · Airport Distance — ${OWNER_NAME}`,
  description:
    "台灣幾點起飛、日本幾點到？選出發與目的地機場、輸入起飛時間，直接算降落當地時間（含 1 小時時差、跨日提示）。也能輸入兩個三碼機場代碼（例如 TPE、FUK），算出飛行距離（公里、英里）跟大概要飛多久，全球約 3,200 個有定期航班的機場；再用起飛當地時間加飛行時間，換算降落地幾點到、隔不隔天。",
  alternates: { canonical: "/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView />;
}

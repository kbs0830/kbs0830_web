import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AirportDistanceView from "@/components/tools/pages/AirportDistanceView";
import { OWNER_NAME } from "@/lib/site/site";

// 機場距離／航程（TODO J5，2026-11-24）。我飛過的機場用中文名（lib/travel/flights.ts），其他用 OurAirports 的英文城市名
// 2026-11-30 併進「航班時差換算」（使用者選了「航班時間合成一個」）：兩個都在算飛多久、幾點到。計算機放在 #arrival，
// 網址參數加 t 前綴（tfrom、tdep…），不跟上面機場代碼的 from／to 打架；/tools/flight-time 由 app/tools/flight-time/route.ts 轉過來（舊參數改成 t*）
export const metadata: Metadata = withShare({
  title: `台灣飛日本多久？各機場距離、飛行時間總表＋幾點到換算 — ${OWNER_NAME}`,
  description:
    "台灣各機場到日本的距離與飛行時間總表（桃園、松山、高雄、台中、台南）。選機場輸入起飛時間，算日本幾點到（含 1 小時時差、跨日）；輸入任兩個三碼機場代碼也能算距離。",
  alternates: { canonical: "/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView />;
}

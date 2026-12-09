import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AirportDistanceView from "@/features/airport-distance/components/AirportDistanceView";
import { hubHighlights } from "@/features/airport-distance/lib/popular-routes";

// 機場距離／航程（TODO J5，2026-11-24）。我飛過的機場用中文名（features/travel/lib/flights.ts），其他用 OurAirports 的英文城市名
// 2026-11-30 併進「航班時差換算」（使用者選了「航班時間合成一個」）：兩個都在算飛多久、幾點到。計算機放在 #arrival，
// 網址參數加 t 前綴（tfrom、tdep…），不跟上面機場代碼的 from／to 打架；/tools/flight-time 由 app/tools/flight-time/route.ts 轉過來（舊參數改成 t*）
// 2026-12-05 答案先行：title／description 直接寫桃園出發幾條代表航線的時間與距離（同一份 routeInfo()，不手寫數字）
const { fuk, nrt, kix, cts } = hubHighlights();

export const metadata: Metadata = withShare({
  title: `台灣飛日本多久？桃園飛東京${nrt.time}｜各機場飛行時間總表`,
  description:
    `桃園飛福岡${fuk.time}、飛東京成田${nrt.time}、飛大阪關西${kix.time}、飛札幌新千歲${cts.time}。` +
    "總表列出桃園、松山、高雄、台中、台南到日本各機場的距離與飛行時間；輸入起飛時間可算日本幾點到（含 1 小時時差、跨日）。",
  alternates: { canonical: "/tools/airport-distance" },
});

export default function Page() {
  return <AirportDistanceView />;
}

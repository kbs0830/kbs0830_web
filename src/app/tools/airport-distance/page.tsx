import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import AirportDistance from "@/components/tools/AirportDistance";
import FlightTimeCalc from "@/components/tools/FlightTimeCalc";
import ToolNote from "@/components/tools/ToolNote";
import { AIRPORTS } from "@/lib/travel/flights";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { DESTINATIONS, ORIGINS, routeSlug } from "@/lib/tools/popular-routes";
import { OWNER_NAME } from "@/lib/site/site";

// 機場距離／航程（TODO J5，2026-11-24）。我飛過的機場用中文名（lib/travel/flights.ts），其他用 OurAirports 的英文城市名
// 2026-11-30 併進「航班時差換算」（使用者選了「航班時間合成一個」）：兩個都在算飛多久、幾點到。計算機放在 #arrival，
// 網址參數加 t 前綴（tfrom、tdep…），不跟上面機場代碼的 from／to 打架；/tools/flight-time 由 app/tools/flight-time/route.ts 轉過來（舊參數改成 t*）
export const metadata: Metadata = withShare({
  title: `機場距離與抵達時間：台北到福岡飛多遠、幾點到（時差換算） · Airport Distance — ${OWNER_NAME}`,
  description:
    "輸入兩個三碼機場代碼（例如 TPE、FUK），算出飛行距離（公里、英里）跟大概要飛多久，全球約 3,200 個有定期航班的機場；再用起飛當地時間加飛行時間，換算降落地幾點到、隔不隔天。",
  alternates: { canonical: "/tools/airport-distance" },
});

const zh = Object.fromEntries(Object.entries(AIRPORTS).map(([code, a]) => [code, a.name]));

export default function AirportDistancePage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Airport Distance"
      title={<>機場距離・抵達時間</>}
      intro="輸入兩個三碼機場代碼，算出兩地的大圓距離（地球表面最短的路線）跟大概要飛多久；下面再用當地時間換算幾點到。網址會記住你查的航線。"
    >
      <ToolJsonLd href="/tools/airport-distance" />
      <Suspense fallback={<div className="min-h-[360px]" />}>
        <AirportDistance zh={zh} />
      </Suspense>
      {/* 抵達時間（原 /tools/flight-time）：機票上都是當地時間，跨時區要自己加減 */}
      <section id="arrival" className="mt-16 scroll-mt-24">
        <h2 className="mb-2 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">抵達時間 · Arrival time</h2>
        <p className="mb-6 text-sm font-light text-(--muted) leading-relaxed">
          機票上的時間都是當地時間：起飛當地時間加上飛行時間，換算降落地幾點到、隔不隔天；或輸入起降時間，反推實際飛了多久。
        </p>
        <Suspense fallback={<div className="min-h-[360px]" />}>
          <FlightTimeCalc prefix="t" />
        </Suspense>
      </section>
      {/* 熱門航線（TODO V3）：每條一頁，第一句就是答案；主工具頁列出來讓人（跟 Google）找得到 */}
      <section className="mt-16">
        <h2 className="mb-4 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">熱門航線 · Popular routes</h2>
        <div className="space-y-4">
          {ORIGINS.map((o) => (
            <div key={o.code}>
              <p className="text-sm font-light text-(--text) mb-1">{o.label} →</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-0.5">
                {DESTINATIONS.map((d) => (
                  <li key={d.code}>
                    <Link
                      href={`/tools/airport-distance/${routeSlug(o.code, d.code)}` as Route}
                      className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors"
                    >
                      {d.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <ToolNote>
        <p>
          機場座標來自 OurAirports（公共領域的開放資料），只收有定期航班的大、中型機場。距離是球面近似；
          飛行時間用 800 km/h 加 30 分鐘起降粗估，實際會因為風向、航路差不少（往東飛通常比較快）。
        </p>
        <p>
          抵達時間的時區用瀏覽器內建的 IANA 時區資料，美國、歐洲、澳洲的夏令時間會依日期自動換算；台灣、日本、韓國沒有夏令時間。
        </p>
        <p>
          我自己搭過的航線畫在{" "}
          <Link href="/flights" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            飛行紀錄
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}

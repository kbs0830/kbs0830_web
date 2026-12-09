import FlightPoster from "@/features/flight-poster/components/FlightPoster";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 中英文頁共用的畫面（2026-12-02 英文版）。飛行紀錄海報產生器（TODO E8，2026-11-29）：免費工具帶流量，作品集接住流量。全部在瀏覽器裡跑，航線不上傳。
export default function FlightPosterView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Flight Poster"
      title={en ? "Flight Log Poster" : <>飛行紀錄海報</>}
      intro={
        en
          ? "Paste the routes you have flown and get a clean route map. Edit the title, then download a PNG or SVG to print or share."
          : "貼上你搭過的航線，畫成一張簡潔的航線地圖。可以改標題，下載 PNG 或 SVG 拿去列印或貼社群。"
      }
    >
      <ToolJsonLd href="/tools/flight-poster" locale={locale} />
      <FlightPoster locale={locale} />
      <ToolFaq href="/tools/flight-poster" locale={locale} />
      <ToolNote href="/tools/flight-poster" locale={locale}>
        {en ? (
          <>
            <p>
              Airport coordinates come from OurAirports (public-domain open data), the same file as{" "}
              <Link href={toolPath(locale, "/tools/airport-distance")} className={link}>
                Airport Distance
              </Link>
              , and include only large and medium airports with scheduled service. The arcs are great-circle routes (the shortest path over the Earth&apos;s surface) drawn on an equirectangular projection, which is why they curve.
            </p>
            <p>
              The routes I have flown myself are drawn on{" "}
              <Link href="/flights" className={link}>
                my flight log
              </Link>{" "}
              (in Chinese), in the same visual language: no base map, just airport dots and thin route arcs.
            </p>
          </>
        ) : (
          <>
            <p>
              機場座標來自 OurAirports（公共領域的開放資料），跟{" "}
              <Link href="/tools/airport-distance" className={link}>
                機場距離
              </Link>{" "}
              同一份，只收有定期航班的大、中型機場。弧線是大圓航線（地球表面最短的路），畫在等距圓柱投影上，所以看起來會彎。
            </p>
            <p>
              我自己搭過的航線畫在{" "}
              <Link href="/flights" className={link}>
                飛行紀錄
              </Link>
              ，用的是同一個語言：沒有底圖，只有機場的點跟航線的細弧線。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}

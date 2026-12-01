import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import FlightPoster from "@/components/tools/FlightPoster";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 飛行紀錄海報產生器（TODO E8，2026-11-29）：免費工具帶流量，作品集接住流量。全部在瀏覽器裡跑，航線不上傳。
export const metadata: Metadata = withShare({
  title: `飛行紀錄海報產生器：貼上航線，畫成一張航線地圖 · Flight Poster — ${OWNER_NAME}`,
  description: "貼上你搭過的航線（機場三碼），在瀏覽器裡畫成一張簡潔的航線海報，下載 PNG 或 SVG。不用註冊、資料不上傳。",
  alternates: { canonical: "/tools/flight-poster" },
});

export default function FlightPosterPage() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Flight Poster"
      title={<>飛行紀錄海報</>}
      intro="貼上你搭過的航線，畫成一張簡潔的航線地圖。可以改標題，下載 PNG 或 SVG 拿去列印或貼社群。"
    >
      <ToolJsonLd href="/tools/flight-poster" />
      <FlightPoster />
      <ToolNote href="/tools/flight-poster">
        <p>
          機場座標來自 OurAirports（公共領域的開放資料），跟{" "}
          <Link href="/tools/airport-distance" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            機場距離
          </Link>{" "}
          同一份，只收有定期航班的大、中型機場。弧線是大圓航線（地球表面最短的路），畫在等距圓柱投影上，所以看起來會彎。
        </p>
        <p>
          我自己搭過的航線畫在{" "}
          <Link href="/flights" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            飛行紀錄
          </Link>
          ，用的是同一個語言：沒有底圖，只有機場的點跟航線的細弧線。
        </p>
      </ToolNote>
    </PageShell>
  );
}

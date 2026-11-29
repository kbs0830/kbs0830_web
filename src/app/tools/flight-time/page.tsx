import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import FlightTimeCalc from "@/components/tools/FlightTimeCalc";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：航班時差換算，邏輯在 lib/tools/flight-time.ts（有單元測試，含夏令時間）
export const metadata: Metadata = withShare({
  title: `航班抵達時間計算：時差換算、飛行多久 · Flight Time — ${OWNER_NAME}`,
  description: "起飛當地時間加飛行時間，算出降落地幾點到、隔不隔天；或輸入起降當地時間，反推實際飛了多久。台灣、日本、韓國、美國等時區，夏令時間自動算。",
  alternates: { canonical: "/tools/flight-time" },
});

export default function Page() {
  return (
    <PageShell backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Flight Time" title={<>航班時差換算</>} intro="機票上的時間都是當地時間：幾點會到？到底飛了多久？跨時區一次算清楚。">
      <ToolJsonLd href="/tools/flight-time" />
      <Suspense fallback={<div className="min-h-[360px]" />}>
        <FlightTimeCalc />
      </Suspense>
      <ToolNote>
        <p>時區用瀏覽器內建的 IANA 時區資料，美國、歐洲、澳洲的夏令時間會依日期自動換算。台灣、日本、韓國沒有夏令時間。</p>
        <p>
          想知道兩個機場相距多遠，用{" "}
          <Link href="/tools/airport-distance" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            機場距離
          </Link>
          ；今天有哪些班機看{" "}
          <Link href="/tools/taiwan-fukuoka" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            台灣⇄福岡直飛
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}

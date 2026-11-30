import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import AreaConverter from "@/components/tools/AreaConverter";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：坪・畳・㎡ 換算，邏輯在 lib/tools/area.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `坪、畳、平方公尺換算：日本租屋 6 畳是幾坪？ · Area — ${OWNER_NAME}`,
  description: "日本租屋看到「6畳」、台灣看「坪」：坪、畳、平方公尺、平方呎互相換算，畳可以選京間、江戸間等不同大小，還能順便算每坪租金。",
  alternates: { canonical: "/tools/area" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Area" title={<>坪・畳・㎡ 換算</>} intro="日本租屋寫「6畳」、台灣寫「坪」，換成同一個單位才好比。">
      <ToolJsonLd href="/tools/area" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[360px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[571px] sm:min-h-[360px]" />}>
        <AreaConverter />
      </Suspense>
      <ToolNote>
        <p>1 坪 = 400/121 ㎡（約 3.3058），日本跟台灣定義相同。畳（榻榻米）的大小各地不同：日本不動產廣告依公平競爭規約，1 畳以 1.62㎡ 以上計；京間、中京間、江戸間、団地間是常見的實際規格（約略值）。</p>
        <p>看房時以平面圖標示的「專有面積（㎡）」為準，畳數只是參考；日本的專有面積一般不含陽台，台灣的坪數常含公設，兩邊不能直接比（以合約為準）。</p>
      </ToolNote>
    </PageShell>
  );
}

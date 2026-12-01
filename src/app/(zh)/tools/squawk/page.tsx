import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SquawkDecoder from "@/components/tools/SquawkDecoder";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Squawk 解讀，資料與出處在 lib/tools/squawk.ts
export const metadata: Metadata = withShare({
  title: `Squawk 轉頻碼是什麼？7500 劫機、7600 通訊失效、7700 緊急、1200 VFR 一次看懂 · Squawk — ${OWNER_NAME}`,
  description: "輸入飛機雷達上的 4 位數轉頻碼（squawk），說明 7500、7600、7700、1200、7000 這些代碼代表什麼、適用哪個地區；也會告訴你 8 跟 9 不可能出現（8 進位）。",
  alternates: { canonical: "/tools/squawk" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Squawk" title={<>轉頻碼（Squawk）解讀</>} intro="飛機雷達上那串 4 位數是什麼？7700 代表緊急狀況，其他呢？">
      <ToolJsonLd href="/tools/squawk" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[742px] sm:min-h-[653px]" />}>
        <SquawkDecoder />
      </Suspense>
      <ToolFaq href="/tools/squawk" />
      <ToolNote>
        <p>
          轉頻碼是飛機的應答機（transponder）回報給二次雷達的 4 位數，管制員靠它在畫面上分辨每一架飛機。每一位只會是 0～7（8 進位），所以一共 4,096 個。大多數時候是管制員臨時指派的，每一趟不同，本身沒有意義；只有少數代碼有固定用途。
        </p>
        <p>
          這裡只收錄有查到出處、各來源一致的：7500、7600、7700 是 ICAO 標準，全世界通用；1200（美國、加拿大的目視飛行）、7400（美國，失去控制連結的無人機）是美國的用法；7000 是多數歐洲國家目視飛行的常用代碼，但我沒找到原始規範，所以標「常見」。軍用與各國自訂的代碼各國自己分配，彼此幾乎沒有共通性，沒有查證過的不寫。各國實際規定請看當地航空資料（AIP）。
        </p>
      </ToolNote>
    </PageShell>
  );
}

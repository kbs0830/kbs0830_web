import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PowerBankCheck from "@/features/power-bank/components/PowerBankCheck";
import PowerBankGov from "@/features/power-bank/components/PowerBankGov";
import PowerBankAirlines from "@/features/power-bank/components/PowerBankAirlines";
import PowerBankQuick from "@/features/power-bank/components/PowerBankQuick";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED, SRC } from "@/features/power-bank/lib/rules";

// 2026-12-08 新工具挑題第 2 名（飛行旅客的下一步需求是行李／行動電源；「mAh 換 Wh」是長青計算題）。
// 規則與官方出處在 features/power-bank/lib/rules.ts；日期是 2026（台灣 04-08、日本 04-24 起每人 2 顆、機上禁止充電），不是 2025
export const metadata: Metadata = withShare({
  title: `行動電源帶上飛機檢查：mAh 換 Wh、100／160 Wh、限帶 2 顆 · 華航長榮星宇 JAL ANA — ${OWNER_NAME}`,
  description: "輸入行動電源的 mAh 和電壓，馬上算出幾 Wh：100 Wh 以下可以帶、100～160 Wh 要先問航空公司、超過 160 Wh 不能帶；只能手提不能託運，台灣 2026-04-08、日本 2026-04-24 起每人限 2 顆、機上禁止充電。整理華航、長榮、星宇、台灣虎航、樂桃、JAL、ANA 官網規定，每項附出處與查證日。",
  alternates: { canonical: "/tools/power-bank" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Power Bank"
      title={<>行動電源帶上飛機檢查</>}
      intro="100 Wh 以下可以隨身帶，100～160 Wh 要先問航空公司，超過 160 Wh 不能帶；只能手提、不能託運，每人最多 2 顆，機上不能充電。輸入 mAh 和電壓，算出幾 Wh、落在哪一段。"
    >
      <ToolJsonLd href="/tools/power-bank" />
      <p className="text-xs text-(--muted) font-light">官方頁面查證日：{CHECKED}</p>
      {/* 佔位高度＝計算器載入後的高度（useSearchParams 要包 Suspense） */}
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[760px]" />}>
        <PowerBankCheck />
      </Suspense>
      <div className="mt-12">
        <PowerBankGov />
      </div>
      <div className="mt-12">
        <PowerBankAirlines />
      </div>
      <div className="mt-12">
        <PowerBankQuick />
      </div>
      <ToolFaq href="/tools/power-bank" />
      <ToolNote related={<RelatedPostsForTool href="/tools/power-bank" inFold />}>
        <p>
          這頁只寫在官方頁面讀到的規定：
          <a href={SRC.caa2026.url} target="_blank" rel="noopener noreferrer" className={link}>台灣民航局 2026 新聞稿</a>、
          <a href={SRC.caa2023.url} target="_blank" rel="noopener noreferrer" className={link}>2023 新聞稿</a>、
          <a href={SRC.mlit.url} target="_blank" rel="noopener noreferrer" className={link}>日本國土交通省新聞稿</a>、
          <a href={SRC.mlitNotice.url} target="_blank" rel="noopener noreferrer" className={link}>國交省旅客通知（PDF）</a>，
          以及華航、長榮、星宇、台灣虎航、樂桃、JAL、ANA 各自的官網頁面（連結在上面每一家下方，查證日 {CHECKED}）。
          官網沒寫清楚的（長榮行動電源 100～160 Wh、台灣虎航的容量與數量表、兩國的罰款金額）這裡不判斷，請看航空公司官網。規定會再改（JAL 公告提到 2027 年 1 月起 IATA 規定可能把上限改成 100 Wh），出發前再看一次。
        </p>
        <p>
          帶電池之外，回台灣入境菸酒、藥妝的免稅額看{" "}
          <Link href="/tools/taiwan-customs" className={link}>回台灣入境免稅額檢查</Link>
          ；去日本入境前的準備看{" "}
          <Link href="/tools/japan-entry" className={link}>日本入境懶人包</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}

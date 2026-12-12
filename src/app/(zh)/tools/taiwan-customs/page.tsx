import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import CustomsCheck from "@/features/taiwan-customs/components/CustomsCheck";
import CustomsQuickList from "@/features/taiwan-customs/components/CustomsQuickList";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED, SRC } from "@/features/taiwan-customs/lib/rules";

// 2026-12-08 新工具挑題第 1 名（搜尋數據：japan-tax 頁面層 125 曝光＝在日本買東西的人，下一步是「帶回台灣會不會超過」）。
// 規則與官方出處在 features/taiwan-customs/lib/rules.ts；去日本那一頭是 /tools/japan-entry
export const metadata: Metadata = withShare({
  title: `回台灣入境免稅額檢查：酒 1.5 公升、菸 1 條、3.5 萬元 · 從日本帶回台灣 — ${OWNER_NAME}`,
  description: "從日本回台灣，每人免稅：酒 1.5 公升（18 歲以上）、捲菸 200 支（20 歲以上）、其他東西合計新臺幣 3 萬 5 千元。輸入買的酒、菸、藥妝、保健食品、茶葉、現金，馬上知道走綠線還是紅線、超過多少；肉乾、新鮮水果、電子煙不能帶。數字出自關務署、防檢署官方頁。",
  alternates: { canonical: "/tools/taiwan-customs" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Taiwan Customs"
      title={<>回台灣入境免稅額檢查</>}
      intro="從日本回台灣，每人免稅：酒 1.5 公升（18 歲以上）、捲菸 200 支＝1 條（20 歲以上）、其他東西合計新臺幣 3 萬 5 千元。肉乾、香腸、新鮮水果、電子煙不能帶。把買的東西加進來，看要走綠線還是紅線。"
    >
      <ToolJsonLd href="/tools/taiwan-customs" />
      <p className="text-xs text-(--muted) font-light">官方頁面查證日：{CHECKED}</p>
      {/* 佔位高度＝計算器載入後的高度（useSearchParams 要包 Suspense） */}
      <Suspense fallback={<div className="min-h-[1600px] sm:min-h-[1400px]" />}>
        <CustomsCheck />
      </Suspense>
      <div className="mt-12">
        <CustomsQuickList />
      </div>
      <ToolFaq href="/tools/taiwan-customs" />
      <ToolNote related={<RelatedPostsForTool href="/tools/taiwan-customs" inFold />}>
        <p>
          這頁只寫在台灣官方頁面讀到的規定：
          <a href={SRC.tobaccoAlcohol.url} target="_blank" rel="noopener noreferrer" className={link}>菸酒</a>、
          <a href={SRC.dutyFree.url} target="_blank" rel="noopener noreferrer" className={link}>免稅及應稅</a>、
          <a href={SRC.drugs.url} target="_blank" rel="noopener noreferrer" className={link}>藥物</a>、
          <a href={SRC.food.url} target="_blank" rel="noopener noreferrer" className={link}>農畜水產品及食品</a>、
          <a href={SRC.cash.url} target="_blank" rel="noopener noreferrer" className={link}>現金</a>（財政部關務署），
          <a href={SRC.aphiaMeat.url} target="_blank" rel="noopener noreferrer" className={link}>動物產品檢疫</a>、
          <a href={SRC.aphia.url} target="_blank" rel="noopener noreferrer" className={link}>不得攜帶清單</a>（農業部動植物防疫檢疫署）。
          官方頁沒寫清楚的（兩種菸混帶怎麼合算、未成年的其他物品額度、乳製品與蛋、泡麵調味包）這裡不判斷，請走紅線問海關。規定會改，出發前再看一次官方頁。
        </p>
        <p>
          去日本時的免稅額度看{" "}
          <Link href="/tools/japan-entry" className={link}>日本入境懶人包</Link>
          ；在日本買東西的消費稅、退稅看{" "}
          <Link href="/tools/japan-tax" className={link}>日本消費稅・退稅</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}

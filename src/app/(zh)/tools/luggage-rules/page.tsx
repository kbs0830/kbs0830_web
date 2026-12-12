import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import LuggageFinder from "@/features/luggage-rules/components/LuggageFinder";
import { AirlineLinks, LuggageAll } from "@/features/luggage-rules/components/LuggageAll";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED, SRC } from "@/features/luggage-rules/lib/rules";

// 2026-12-09 新工具挑題「台日行李規定」：去日本、回台灣，這東西能不能帶、手提還是託運、入境會不會被沒收。
// 規則與官方出處在 features/luggage-rules/lib/rules.ts；行動電源細節在 /tools/power-bank、回台灣免稅額在 /tools/taiwan-customs（不重複）
export const metadata: Metadata = withShare({
  title: `台日行李規定速查：液體 100ml、剪刀、打火機、肉乾、水果能不能帶 · 手提還是託運 — ${OWNER_NAME}`,
  description: "去日本、回台灣，這東西能不能帶？搜尋或點物品，看手提、託運、入境三關：液體 100 ml 與 1 公升夾鏈袋、剪刀（日本 6 cm 以下可手提、台灣要託運）、打火機只能隨身 1 個、肉乾兩邊都不能帶、芒果不行但鳳梨申報可以。每項附台灣民航局、日本國交省、動物檢疫所、植物防疫所、防檢署出處與查證日。",
  alternates: { canonical: "/tools/luggage-rules" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Luggage Rules"
      title={<>台日行李規定速查</>}
      intro="每件東西要過三關：手提、託運、入境。液體手提每瓶 100 ml 以下；刀剪放託運；打火機只能隨身 1 個；肉乾和新鮮水果兩邊都不能帶。選方向、搜尋或點物品，看卡在哪一關。"
    >
      <ToolJsonLd href="/tools/luggage-rules" />
      <p className="mb-4 text-xs text-(--muted) font-light">官方頁面查證日：{CHECKED}</p>
      {/* 佔位高度＝查詢器載入後（沒選物品時）的高度；useSearchParams 要包 Suspense */}
      <Suspense fallback={<div className="min-h-[1180px] sm:min-h-[820px]" />}>
        <LuggageFinder />
      </Suspense>
      <div className="mt-10">
        <LuggageAll />
      </div>
      <div className="mt-10">
        <AirlineLinks />
      </div>
      <ToolFaq href="/tools/luggage-rules" />
      <ToolNote related={<RelatedPostsForTool href="/tools/luggage-rules" inFold />}>
        <p>
          這頁只寫在官方頁面讀到的規定：
          <a href={SRC.caaNotice.url} target="_blank" rel="noopener noreferrer" className={link}>台灣民航局公告（2024-06-18）</a>、
          <a href={SRC.caaQa.url} target="_blank" rel="noopener noreferrer" className={link}>民航局安檢問答集</a>、
          <a href={SRC.caaLighter.url} target="_blank" rel="noopener noreferrer" className={link}>打火機海報</a>、
          <a href={SRC.mlitKokuji.url} target="_blank" rel="noopener noreferrer" className={link}>日本國交省告示（2026-04-24 適用）</a>、
          <a href={SRC.mlitDaihyo.url} target="_blank" rel="noopener noreferrer" className={link}>國交省代表例</a>、
          <a href={SRC.mlitLiquid.url} target="_blank" rel="noopener noreferrer" className={link}>國交省液體清單</a>、
          <a href={SRC.aqsMeat.url} target="_blank" rel="noopener noreferrer" className={link}>動物檢疫所</a>、
          <a href={SRC.ppsTw.url} target="_blank" rel="noopener noreferrer" className={link}>植物防疫所台灣頁</a>、
          <a href={SRC.aphia.url} target="_blank" rel="noopener noreferrer" className={link}>防檢署入境旅客專區</a>
          （查證日 {CHECKED}）。
        </p>
        <p>
          官方沒寫明的（台灣出發的電子菸、防狼噴霧、刮鬍刀，泡麵肉燥包、鳳梨酥能不能進日本，蛋與乳製品能不能帶回台灣）標「官方沒寫明」，不判斷；台灣肉品罰款只寫法條的 1 萬～100 萬元，網路常見的「首次 20 萬」在官方頁沒讀到。安檢人員可以依形狀、材質另外判斷，航空公司也可能更嚴，出發前以官網為準。
        </p>
        <p>
          行動電源幾 Wh、能帶幾顆看{" "}
          <Link href="/tools/power-bank" className={link}>行動電源帶上飛機檢查</Link>
          ；回台灣菸酒、藥妝免稅額看{" "}
          <Link href="/tools/taiwan-customs" className={link}>回台灣入境免稅額檢查</Link>
          ；去日本入境前的準備看{" "}
          <Link href="/tools/japan-entry" className={link}>日本入境懶人包</Link>。
        </p>
      </ToolNote>
    </PageShell>
  );
}

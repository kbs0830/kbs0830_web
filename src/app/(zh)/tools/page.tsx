import type { Metadata } from "next";
import DotList from "@/components/ui/DotList";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import ToolsExplorer from "@/components/tools/ToolsExplorer";
import { TOOL_KINDS, TOOL_PAGES } from "@/lib/site/site-map";
import { OWNER_NAME } from "@/lib/site/site";

// 小工具總覽（2026-11-24，決策表 J 系列）。2026-11-29 依 TOOL_KINDS 分組（跟右上角選單同一套分類），
// 同日加搜尋、分類篩選、收藏（components/tools/ToolsExplorer.tsx）。清單跟 Ctrl+K 共用 lib/site/site-map.ts 的 TOOL_PAGES（頁尾只放一個「小工具」入口）
export const metadata: Metadata = withShare({
  title: `小工具 · Tools — ${OWNER_NAME}`,
  description: "日幣換匯比價、台灣⇄福岡直飛班機、福岡穿搭、機場距離與抵達時間、日本消費稅、日本元號換算、坪畳換算、日文漢字、爬蟲檢查、時間戳記轉換。免費、不用登入、不存你輸入的東西。",
  alternates: { canonical: "/tools" },
});

export default function ToolsPage() {
  return (
    <PageShell eyebrow="Tools" title={<DotList items={["道具", "小工具"]} />} intro="旅行跟寫程式時自己會用的小工具。可以搜尋、依分類篩選，按星號收藏常用的。">
      <ToolsExplorer
        kinds={TOOL_KINDS}
        tools={TOOL_PAGES.map(({ href, zh, en, desc, kind, isNew }) => ({ href, zh, en, desc, kind, isNew }))}
      />
    </PageShell>
  );
}

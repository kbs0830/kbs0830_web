import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TaiwanFukuokaView from "@/components/tools/TaiwanFukuokaView";
import { OWNER_NAME } from "@/lib/site/site";

// 台灣 ⇄ 福岡直飛（TODO J2，2026-11-24，使用者把「高雄 ⇄ 福岡」改成「台灣各機場」）。
// 福岡空港的看板（/airports 已經在抓、3 分鐘快取）本來就有每班的出發／抵達機場，篩出台灣的就是全部直飛，不用另外接桃園機場。
// 2026-12-02 雙語版：頁面本體搬到 components/tools/TaiwanFukuokaView.tsx（中英共用），這裡只剩 metadata。
export const metadata: Metadata = withShare({
  title: `高雄、桃園、台中飛福岡直飛班機（今天）：班次、航空公司、延誤 · TW⇄FUK — ${OWNER_NAME}`,
  description: "今天高雄、桃園、台中⋯⋯台灣各機場飛福岡的全部直飛班機：幾點飛、幾點到、哪家航空、有沒有延誤。資料來自福岡空港，每 3 分鐘更新。",
  alternates: { canonical: "/tools/taiwan-fukuoka" },
});

export default function TaiwanFukuokaPage() {
  return <TaiwanFukuokaView />;
}

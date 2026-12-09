import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import TaiwanFukuokaView from "@/features/taiwan-fukuoka/components/TaiwanFukuokaView";

// 台灣 ⇄ 福岡直飛（TODO J2，2026-11-24，使用者把「高雄 ⇄ 福岡」改成「台灣各機場」）。
// 福岡空港的看板（/airports 已經在抓、3 分鐘快取）本來就有每班的出發／抵達機場，篩出台灣的就是全部直飛，不用另外接桃園機場。
// 2026-12-02 雙語版：頁面本體搬到 features/taiwan-fukuoka/components/TaiwanFukuokaView.tsx（中英共用），這裡只剩 metadata。
export const metadata: Metadata = withShare({
  title: "台灣飛福岡直飛班機｜台中、高雄、桃園今日時刻與航班號",
  description: "台中飛福岡、高雄飛福岡、桃園飛福岡今天有哪些直飛班機：幾點起飛、幾點抵達、航班號、哪家航空、有沒有延誤，每 3 分鐘更新。",
  alternates: { canonical: "/tools/taiwan-fukuoka" },
});

export default function TaiwanFukuokaPage() {
  return <TaiwanFukuokaView />;
}

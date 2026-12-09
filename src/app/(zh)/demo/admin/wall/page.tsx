import type { Metadata } from "next";
import { Suspense } from "react";
import WallBoard from "@/features/admin/components/WallBoard";
import { demoWallAlerts, demoWallTiles } from "@/features/admin/lib/demo-data";

// 維運看板的範例（TODO T1，2026-11-30）：真的看板是 /admin/wall（只有站長看得到），這裡用編的數字示範「平常」的樣子。
// 沒有連結（不在後台參觀的分頁列），要看的話直接打網址；/demo/admin/wall/warn 是「出事了」的樣子。noindex 由 demo 的 layout 負責。
export const metadata: Metadata = { title: "看板範例" };

export default function Page() {
  // 看板用 Date.now() 當時鐘：靜態頁預先產生時不能讀現在時間，包 Suspense 讓它只在瀏覽器端出來（真的 /admin/wall 本來就是即時頁）
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <WallBoard tiles={demoWallTiles(false)} alerts={demoWallAlerts} generatedAt={Date.parse("2026-11-26T16:44:00+08:00")} demoFrozen />
    </Suspense>
  );
}

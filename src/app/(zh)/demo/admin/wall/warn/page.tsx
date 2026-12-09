import type { Metadata } from "next";
import { Suspense } from "react";
import WallBoard from "@/features/admin/components/WallBoard";
import { demoWallAlerts, demoWallTiles } from "@/features/admin/lib/demo-data";

// 維運看板「出事了」的範例：部署失敗、雷達離線，那兩格＋標題變 --warn 色（其餘照舊墨色）
export const metadata: Metadata = { title: "看板範例（出事了）" };

export default function Page() {
  // 看板用 Date.now() 當時鐘：靜態頁預先產生時不能讀現在時間，包 Suspense 讓它只在瀏覽器端出來（真的 /admin/wall 本來就是即時頁）
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <WallBoard tiles={demoWallTiles(true)} alerts={demoWallAlerts} generatedAt={Date.parse("2026-11-26T16:44:00+08:00")} demoFrozen />
    </Suspense>
  );
}

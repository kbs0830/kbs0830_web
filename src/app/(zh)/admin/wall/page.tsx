import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import WallBoard from "@/features/admin/components/WallBoard";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import { tidyIsoTimes } from "@/features/admin/lib/log-text";
import { overviewModel } from "@/features/admin/lib/views";

// 家裡的維運看板（TODO T1，2026-11-30）：給平板常駐用的全螢幕頁，資料沿用後台總覽（overviewModel），沒有分頁列、沒有搜尋框。
// 只有站長看得到（跟其他後台頁一樣：proxy.ts 先擋、頁面裡再驗一次，驗不過回 404）。畫面與防烙印在 features/admin/components/WallBoard.tsx。
export const metadata: Metadata = { title: "看板", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <Wall />
    </Suspense>
  );
}

// 「現在」放在元件外的函式（Cache Components：不能在元件本體呼叫 Date.now()）
const load = () => ({ model: overviewModel(new Date(), { inbox: false }), at: Date.now() });

async function Wall() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  const { model, at } = load();
  const alertsBlock = model.blocks.find((b) => b.kind === "log" && b.en === "Alerts");
  const alerts = alertsBlock && alertsBlock.kind === "log" ? alertsBlock.rows.map((r) => ({ time: r.time, text: tidyIsoTimes(r.text), warn: r.tone === "warn" })) : [];
  // 看板只放跟「有沒有事」有關的格子（下一封報表、記憶體對眼角掃一下沒幫助）
  const tiles = model.tiles.filter((t) => !t.label.startsWith("下一封") && t.label !== "記憶體" && t.label !== "待辦" && t.label !== "工人");
  return <WallBoard tiles={tiles} alerts={alerts} generatedAt={at} />;
}

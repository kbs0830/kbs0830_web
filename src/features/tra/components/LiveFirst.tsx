import { connection } from "next/server";
import { setTimeout as sleep } from "node:timers/promises";
import { liveContext, liveListOf } from "@/features/tra/lib/live";
import type { LiveListResp } from "@/features/tra/lib/live-types";
import type { Locale } from "@/shared/i18n/config";
import LiveTool from "@/features/tra/components/LiveTool";

// /tools/tra 預設分頁「即時誤點」的第一屏（2026-12-04，A21s 實機 LCP 2,028 ms 的修正）：
// LCP 是「現在全線有 N 班車在跑…」這句，原本要等 JS 水合完、瀏覽器再抓 /api/tra/live 才畫得出來。
// 改成伺服器在 TraView 的 <Suspense> 裡把全線概況算好、跟 HTML 一起串流（資料一樣走 3 分鐘的 TDX 快取，不多用額度）。
// 快取剛好過期、TDX 慢的時候最多等 FIRST_WAIT_MS：超過就先送沒有資料的版本（跟以前一樣水合後自己抓），不讓整塊卡住。
const FIRST_WAIT_MS = 1500;

/** 伺服器先算的全線概況；班表抓不到或太慢回 undefined（Date.now() 放在元件外面） */
async function firstScreen(): Promise<{ data: LiveListResp; at: number } | undefined> {
  const ctx = await Promise.race([liveContext().catch(() => null), sleep(FIRST_WAIT_MS, null, { ref: false })]);
  return ctx ? { data: liveListOf(ctx), at: Date.now() } : undefined;
}

export default async function LiveFirst({ locale }: { locale: Locale }) {
  await connection();
  return <LiveTool locale={locale} initial={await firstScreen()} />;
}

import { connection } from "next/server";
import { setTimeout as sleep } from "node:timers/promises";
import { getJpyRate, type JpyRate } from "@/features/jpy/lib/jpy-rate";
import type { Locale } from "@/shared/i18n/config";
import JpyExchange from "@/features/jpy/components/JpyExchange";

// /tools/jpy 第一屏（2026-12-04，A21s 實機 LCP 2,068 ms 的修正）：LCP 是「今天換日幣現鈔最便宜的是…」這句，
// 原本整個比價工具只在瀏覽器畫（useSearchParams 讓預先產生的外殼只有佔位），要等 JS 水合、再抓 /api/jpy-rate 才出現。
// 改成伺服器在頁面的 <Suspense> 裡用同一份記憶體快取（features/jpy/lib/jpy-rate.ts，10 分鐘）把牌價先帶進來、跟 HTML 一起串流。
// 快取剛好過期、銀行網站慢的時候最多等 FIRST_WAIT_MS：超過就送沒有資料的版本（跟以前一樣水合後自己抓）。
const FIRST_WAIT_MS = 1500;

async function firstRate(): Promise<JpyRate | undefined> {
  const r = await Promise.race([getJpyRate().catch(() => null), sleep(FIRST_WAIT_MS, undefined, { ref: false })]);
  // 跟 /api/jpy-rate 一樣：完全沒有資料給空的（畫面顯示「讀不到」）
  return r === undefined ? undefined : (r ?? { banks: [], trend: [] });
}

export default async function JpyExchangeFirst({ locale }: { locale?: Locale }) {
  await connection();
  return <JpyExchange locale={locale} initial={await firstRate()} />;
}

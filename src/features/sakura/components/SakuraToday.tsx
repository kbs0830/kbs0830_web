"use client";

import { sakuraToday } from "@/features/koyo/lib/today";
import type { Station } from "@/features/koyo/lib/data";
import { useTodayYmd } from "@/shared/client/use-today";

// /tools/sakura 第一屏的「今天」一句話（2026-12-10，結論先行包）：「今天（12/10）福岡的櫻花：…」。
// 平年日同一份氣象廳資料（features/koyo/data）；今天的日期在瀏覽器才知道（靜態外殼不能讀時間），hydration 前先預留高度。
// station 由 server 端挑好傳進來（不要在 client import data.ts，整份 58 站會跟進 bundle）。
// 只放一個城市（福岡）：頁面其他城市的日期在下面的圖與列表。
export default function SakuraToday({ station }: { station: Station }) {
  const ymd = useTodayYmd();
  const today: [number, number] | null = ymd ? [Number(ymd.slice(5, 7)), Number(ymd.slice(8, 10))] : null;
  return (
    <p className="min-h-20 text-base font-normal leading-relaxed text-(--text) text-pretty sm:min-h-7" aria-live="polite" data-testid="sakura-today">
      {today ? sakuraToday(station, today, Number(ymd.slice(0, 4))) : ""}
    </p>
  );
}

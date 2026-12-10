"use client";

import { useSyncExternalStore } from "react";
import { twYmd } from "@/shared/format";

// 「今天」（台灣日期，2026-12-10 櫻花、紅葉頁的一句話結論用）。
// 靜態外殼不能在 render 時讀時間（Cache Components 會凍結在 build 那天），所以走 useSyncExternalStore：
// server 與 hydration 的第一次 render 拿 ""（呼叫端要預留高度），hydration 後才換成瀏覽器的真實日期，不會 mismatch。
// 快照是字串（一天才變一次），不會每次 render 都換參考。
const subscribe = () => () => {};

/** 今天的台灣日期 "2026-12-10"；伺服器端與 hydration 第一次是 "" */
export function useTodayYmd(): string {
  return useSyncExternalStore(subscribe, () => twYmd(Date.now()), () => "");
}

/** 今天的 [月, 日]（台灣日期）；還不知道（伺服器端）回 null */
export function useTodayMd(): [number, number] | null {
  const ymd = useTodayYmd();
  return ymd ? [Number(ymd.slice(5, 7)), Number(ymd.slice(8, 10))] : null;
}
